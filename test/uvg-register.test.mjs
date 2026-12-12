import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { importSeed,newState,emptyRow,validateState,deriveCharacter,deriveCaravan,reviewPatch,applyReviewedPatch,viewerState,movePersonalToCaravan,moveCaravanToPersonal,attributeModifier,playerInitial } from "../assets/js/uvg-register-model.js";
import {handleUvgRegister,handlePublicUvgRegister,roleForEmail,authenticateUvgRequest,config} from "../netlify/functions/uvg-register.mjs";
import {buildCharacterPdf} from "../assets/js/uvg-register-pdf.js";
import {PDFDocument} from "../assets/vendor/pdf-lib.esm.min.js";
const sample=()=>importSeed({
  schema_version:"1.0",campaign:"UVG + WWN",characters:[{
    id:"traveler-one",identity:{name:"Test Traveler",player:"Sample User",level:1,xp:0},
    source:{file:"synthetic-scan.pdf",pdf_page:2,source_sha256:"example"},
    background:{name:"Merchant"},class_record:{name:"Expert"},
    attributes:{str:{score:14,modifier_written:0},dex:{score:15,modifier_written:1},con:{score:9,modifier_written:0},int:{score:13,modifier_written:0},wis:{score:8,modifier_written:0},cha:{score:10,modifier_written:0}},
    saves:{physical:15,evasion:14,mental:15,luck:15},combat:{armor_class:11,max_hp:4,current_hp:0},skills:{Trade:0,Notice:0},
    armor:[{name:"Nomad Robes",ac_written:"11",worn_box_checked:true}],foci:[{name:"Dealmaker",level_written:1}],
    readied_items:[{name:"Rope",encumbrance_written:1,quantity_written:1}],
    uncertainties:[{field:"con",location:"attributes",reading:"9",reason:"Test flag",confidence:"medium"}],
    rules_review:[{field:"saves.physical",issue:"Incorrect",suggested:"Review",reference:"WWN"}],
    marginal_notes:[{location:"margin",text:"Notes for testing"}]
  }]
});
class MemoryStore{
  value=null;counter=0;
  async getWithMetadata(){return this.value===null?null:{data:structuredClone(this.value),etag:String(this.counter)};}
  async setJSON(key,value,options){
    if((options.onlyIfNew&&this.value!==null)||(options.onlyIfMatch&&options.onlyIfMatch!==String(this.counter)))return {modified:false};
    this.counter++;this.value=structuredClone(value);return {modified:true,etag:String(this.counter)};
  }
}
const req=(method,body,headers={})=>new Request("https://example.com/api/uvg/register",{method,headers:{"content-type":"application/json",...headers},body:body===undefined?undefined:JSON.stringify(body)});
test("seed preserves unknown versus rank zero, written values, and source flags",()=>{
  const s=sample(),c=s.characters[0];assert.deepEqual(validateState(s),[]);
  assert.equal(c.identity.player,"S");
  assert.equal(c.skills.Trade,0);assert.equal(c.skills.Heal,null);
  assert.equal(c.combat.current_hp,0);assert.equal(c.attributes.str.modifier_written,0);
  assert.equal(c.source.pdf_page,2);assert.equal(c.review.length,2);
  const copy=importSeed(s);assert.deepEqual(copy,s);
});
test("derive WWN stats with explicit GM overrides; unknown level remains unknown",()=>{
  const c=sample().characters[0],d=deriveCharacter(c);
  assert.deepEqual([3,4,7,8,13,14,17,18].map(attributeModifier),[-2,-1,-1,0,0,1,1,2]);
  assert.equal(d.calculated["modifiers.str"],1);
  assert.equal(d.calculated["saves.physical"],14);
  assert.equal(d.calculated["combat.armor_class"],12);
  assert.equal(d.calculated["combat.base_attack"],0);
  assert.equal(d.calculated.max_readied,7);
  assert(d.warnings.some(w=>w.includes("recorded 11, calculated 12")));
  c.overrides["modifiers.str"]=2;c.overrides["combat.armor_class"]=19;
  const o=deriveCharacter(c);assert.equal(o.effective["saves.physical"],13);assert.equal(o.effective["combat.armor_class"],19);
  c.identity.level=null;assert.equal(deriveCharacter(c).calculated["saves.physical"],null);
  c.identity.level=5;c.class_record.name="Adventurer - Warrior/Expert";assert.equal(deriveCharacter(c).effective["combat.base_attack"],4);
});
test("caravan totals and supply duration are computed from explicit sacks and use",()=>{
  const c=newState().caravan;
  assert.equal(deriveCaravan(c).remaining,null);
  c.transport.push({...emptyRow("transport"),name:"Wagon",capacity_sacks:12});
  c.supplies.push({...emptyRow("supplies"),name:"Rations",kind:"Supplies",sacks:6});
  c.cargo.push({...emptyRow("cargo"),name:"Silk",sacks:2});c.weeklySupplyUse=3;
  const d=deriveCaravan(c);assert.equal(d.remaining,4);assert.equal(d.supplyWeeks,2);
  c.cargo.push({...emptyRow("cargo"),name:"Unknown load"});assert.equal(deriveCaravan(c).remaining,null);
});
test("whole-row transfers move rather than duplicate; UVG sacks and WWN Enc are not converted",()=>{
  let s=sample(),c=s.characters[0];
  s=movePersonalToCaravan(s,c.id,"readied_items",0);
  assert.equal(s.characters[0].readied_items.length,0);assert.equal(s.caravan.cargo[0].name,"Rope");
  assert.equal(s.caravan.cargo[0].sacks,null);
  s=moveCaravanToPersonal(s,0,c.id,"stowed_items");
  assert.equal(s.caravan.cargo.length,0);assert.equal(s.characters[0].stowed_items[0].name,"Rope");
  assert.equal(s.characters[0].stowed_items[0].encumbrance_written,null);
});
test("scan proposal checks current value and schema, applies only approved entries",()=>{
  const s=sample();
  const patch={schemaVersion:1,changes:[
    {characterId:"traveler-one",path:"identity.xp",before:0,after:2,source:"test page",confidence:"high"},
    {characterId:"traveler-one",path:"skills.Heal",before:null,after:0},
    {characterId:"traveler-one",path:"skills.Trade",before:1,after:2},
    {target:"caravan",path:"location",before:null,after:"Violet City"}
  ]};
  assert.deepEqual(reviewPatch(s,patch).map(x=>x.matches),[true,true,false,true]);
  const n=applyReviewedPatch(s,patch,[0,1,3]);assert.equal(n.characters[0].identity.xp,2);assert.equal(n.characters[0].skills.Heal,0);
  assert.equal(n.caravan.location,"Violet City");assert.equal(s.characters[0].identity.xp,0);
  assert.throws(()=>applyReviewedPatch(s,patch,[2]),/stale/);
  assert.throws(()=>reviewPatch(s,{schemaVersion:1,changes:[{characterId:"traveler-one",path:"__proto__.x",before:null,after:1}]}),/Invalid field/);
  assert.throws(()=>reviewPatch(s,{schemaVersion:1,changes:[{characterId:"traveler-one",path:"source.pdf_page",before:2,after:3}]}),/cannot/);
  assert.throws(()=>reviewPatch(s,{schemaVersion:1,changes:[{characterId:"traveler-one",path:"skills.Trade",before:0,after:7}]}),/integer/);
});
test("viewer data hides source, review and GM notes",()=>{
  const s=sample();s.caravan.gm_notes="private";s.characters[0].gm_notes="private";s.characters[0].identity.player="Erik Miller";
  const v=viewerState(s);assert.equal(v.characters[0].source.file,null);assert.equal(v.characters[0].review.length,0);
  assert.equal(v.characters[0].gm_notes,null);assert.equal(v.caravan.gm_notes,null);assert.equal(v.characters[0].identity.name,"Test Traveler");assert.equal(v.characters[0].identity.player,"E");assert.equal(s.characters[0].identity.player,"Erik Miller");
});
test("API authorization, initialization, conditional saves, rejection and privacy",async()=>{
  assert.deepEqual(config.path,["/api/uvg/register","/gm/api/uvg/register"]);
  assert.equal(roleForEmail("GM@EXAMPLE.COM","gm@example.com"),"gm");
  assert.equal(roleForEmail("player@example.com","gm@example.com"),null);
  assert.equal(roleForEmail("bad@example.com","gm@example.com"),null);
  const store=new MemoryStore();const s=sample();s.characters[0].identity.player="Erik Miller";
  assert.equal((await handleUvgRegister(req("GET"),null,store)).status,401);
  assert.equal((await handlePublicUvgRegister(req("GET"),store)).status,200);
  assert.equal((await handlePublicUvgRegister(req("PUT",{state:s,revision:0}),store)).status,405);
  assert.equal((await handleUvgRegister(req("PUT",{state:s,revision:0}),"viewer",store)).status,403);
  assert.equal((await handleUvgRegister(req("PUT",{state:s,revision:0},{origin:"https://other.com"}),"gm",store)).status,403);
  assert.equal((await handleUvgRegister(req("PUT",{revision:0}),"gm",store)).status,400);
  assert.equal((await handleUvgRegister(req("GET"),"gm",store)).status,200);
  let res=await handleUvgRegister(req("PUT",{state:s,revision:0}),"gm",store);assert.equal(res.status,200);assert.equal((await res.json()).revision,1);
  res=await handleUvgRegister(req("GET"),"viewer",store);assert.equal(res.headers.get("cache-control"),"private, no-store, max-age=0");assert.equal((await res.json()).state.characters[0].review.length,0);
  const publicView=await handlePublicUvgRegister(req("GET"),store);const publicData=await publicView.json();
  assert.equal(publicData.state.characters[0].identity.player,"E");assert.equal(store.value.state.characters[0].identity.player,"E");
  assert.equal(publicData.state.characters[0].source.file,null);assert.equal(publicData.state.characters[0].gm_notes,null);
  const changed=structuredClone(s);changed.characters[0].identity.xp=5;changed.caravan.location="Violet City";
  assert.equal((await handleUvgRegister(req("PUT",{state:changed,revision:0}),"gm",store)).status,409);
  assert.equal(store.value.state.characters[0].identity.xp,0);
  res=await handleUvgRegister(req("PUT",{state:changed,revision:1}),"gm",store);assert.equal(res.status,200);
  assert.equal(store.value.state.characters[0].identity.xp,5);assert.equal(store.value.state.caravan.location,"Violet City");
});
test("fillable PDF export retains interactive values and uses calculated stat",async()=>{
  const bytes=await readFile(new URL("../assets/pdfs/UVG_register_fillable.pdf",import.meta.url));
  const blank=await PDFDocument.load(bytes);assert.equal(blank.getPageCount(),2);
  const char=sample().characters[0];char.identity.player="Sample User";
  const doc=await PDFDocument.load(await buildCharacterPdf(bytes,char));
  const f=doc.getForm();assert.equal(f.getFields().length,316);
  assert.equal(f.getTextField("identity.name").getText(),"Test Traveler");
  assert.equal(f.getTextField("identity.player").getText(),"S");
  assert.equal(f.getTextField("skills.Trade").getText(),"0");
  assert.equal(f.getTextField("combat.armor_class").getText(),"12");
  assert.equal(f.getCheckBox("armor.1.worn").isChecked(),true);
});

test("player initials remain canonical when importing old backups and applying proposed edits",()=>{
  assert.deepEqual(["Erik Miller","Alex","Brian Richards","John P","Garrett","",null,"  éric"].map(playerInitial),["E","A","B","J","G",null,null,"É"]);
  const original=sample();original.characters[0].identity.player="Sample User";
  const restored=importSeed(original);assert.equal(restored.characters[0].identity.player,"S");
  const patch={schemaVersion:1,changes:[{characterId:"traveler-one",path:"identity.player",before:"S",after:"Erik Miller"}]};
  assert.equal(reviewPatch(restored,patch)[0].after,"E");
  assert.equal(applyReviewedPatch(restored,patch,[0]).characters[0].identity.player,"E");
});

test("Netlify function routing is statically readable during bundling",async()=>{
  const source=await readFile(new URL("../netlify/functions/uvg-register.mjs",import.meta.url),"utf8");
  // Runtime equality alone did not catch Netlify's static extraction failure.
  assert.match(source,/export\s+const\s+config\s*=\s*\{\s*path\s*:\s*\[\s*"\/api\/uvg\/register"\s*,\s*"\/gm\/api\/uvg\/register"\s*\]/);
});

test("before initialization the public roster contains all five prepared characters without private metadata",async()=>{
  const store=new MemoryStore();
  const r=await handlePublicUvgRegister(req("GET"),store);
  assert.equal(r.status,200);
  const data=await r.json();
  assert.equal(data.initialized,false);
  assert.equal(data.revision,0);
  assert.equal(data.state.characters.length,5);
  assert.equal(data.state.characters.map(c=>c.identity.player).join(""),"EABJG");
  assert.equal(store.value,null);
  for(const c of data.state.characters){
    assert.equal(c.source.file,null);assert.equal(c.source.source_sha256,null);
    assert.equal(c.gm_notes,null);assert.equal(c.review.length,0);assert.equal(c.override_notes,null);
  }
  const gm=await handleUvgRegister(req("GET"),"gm",store);
  assert.equal((await gm.json()).state.characters.length,5);
  const saved=await handleUvgRegister(req("PUT",{state:data.state,revision:0}),"gm",store);
  assert.equal(saved.status,200);assert.equal((await saved.json()).initialized,true);
  const current=await handlePublicUvgRegister(req("GET"),store);assert.equal((await current.json()).initialized,true);
});
test("authenticate GM with a verified header or signed application cookie, fail closed with safe diagnostics",async()=>{
  const env={CLOUDFLARE_ACCESS_UVG_AUD:"correct-audience",UVG_GM_EMAILS:"gm@example.com",CLOUDFLARE_ACCESS_TEAM_DOMAIN:"example.cloudflareaccess.com"};
  const verify=async(token,issuer,audience)=>{
    assert.equal(issuer,"https://example.cloudflareaccess.com");assert.equal(audience,"correct-audience");
    if(token==="expired")throw Object.assign(new Error("expired"),{code:"ERR_JWT_EXPIRED"});
    if(token==="wrong-aud")throw Object.assign(new Error("wrong audience"),{code:"ERR_JWT_CLAIM_VALIDATION_FAILED",claim:"aud"});
    if(token==="wrong-iss")throw Object.assign(new Error("wrong issuer"),{code:"ERR_JWT_CLAIM_VALIDATION_FAILED",claim:"iss"});
    if(token==="bad")throw new Error("signature");
    return {payload:{email:token==="other"?"other@example.com":"gm@example.com",exp:123}};
  };
  assert.equal((await authenticateUvgRequest(req("GET"),env,verify)).reason,"missing_token");
  assert.equal((await authenticateUvgRequest(req("GET"),{},verify)).reason,"missing_config");
  const header=(token)=>req("GET",undefined,{"cf-access-jwt-assertion":token});
  assert.equal((await authenticateUvgRequest(header("valid"),env,verify)).role,"gm");
  assert.equal((await authenticateUvgRequest(req("GET",undefined,{cookie:"x=1; CF_Authorization=valid; another=2"}),env,verify)).role,"gm");
  assert.equal((await authenticateUvgRequest(header("wrong-aud"),env,verify)).reason,"audience_mismatch");
  assert.equal((await authenticateUvgRequest(header("wrong-iss"),env,verify)).reason,"issuer_mismatch");
  assert.equal((await authenticateUvgRequest(header("expired"),env,verify)).reason,"expired_token");
  assert.equal((await authenticateUvgRequest(header("other"),env,verify)).status,403);
  assert.equal((await authenticateUvgRequest(req("GET",undefined,{"cf-access-jwt-assertion":"bad",cookie:"CF_Authorization=valid"}),env,verify)).reason,"invalid_token");
});
