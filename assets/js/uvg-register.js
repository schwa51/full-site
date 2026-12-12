import {ATTRIBUTES,SKILLS,SAVES,COMBAT,OVERRIDE_KEYS,ROW_SCHEMAS,emptyRow,importSeed,validateState,deriveCharacter,deriveCaravan,reviewPatch,applyReviewedPatch,movePersonalToCaravan,moveCaravanToPersonal,playerInitial} from "./uvg-register-model.js";
import {downloadCharacterPdf} from "./uvg-register-pdf.js";

const ROOT=document.querySelector("#uvg-register");
const PUBLIC_API="/api/uvg/register";
const ADMIN_API="/gm/api/uvg/register";
const PAGE="/vault/systems/uvg/characters/";
const LOGIN=ADMIN_API+"?login=1";
const editingRequested=new URLSearchParams(window.location.search).get("edit")==="1";
const API=editingRequested?ADMIN_API:PUBLIC_API;
const $=s=>ROOT?.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);
const val=v=>v===null||v===undefined||v===""?"—":typeof v==="boolean"?(v?"Yes":"No"):String(v);
const signed=v=>v===null||v===undefined?"—":v>0?"+"+v:String(v);
const title=k=>k.replaceAll("_"," ").replace(/([a-z])([A-Z])/g,"$1 $2").replace(/^./,s=>s.toUpperCase());
const attrName={str:"Strength",dex:"Dexterity",con:"Constitution",int:"Intelligence",wis:"Wisdom",cha:"Charisma"};
const pathAttr=p=>esc(JSON.stringify(p));
const getPath=(o,p)=>p.reduce((a,k)=>a?.[k],o);
const setPath=(o,p,value)=>{p.slice(0,-1).reduce((a,k)=>a[k],o)[p.at(-1)]=value;};
const GM=()=>role==="gm";
let role=null,revision=0,updatedAt=null,state=null,dirty=false,saving=false,activeTab="overview",selectedId=null,loadError=null,notice="";
let scanPatch=null,scanEntries=[],patchText="";
const canSave=()=>GM()&&state&&(dirty||revision===0)&&!saving;
let detailsOpen=new Map();

function btn(label,action,attrs="",klass=""){return '<button type="button" class="uvgr-btn '+klass+'" data-action="'+action+'" '+attrs+'>'+esc(label)+'</button>';}
function section(name,content,open=true,key=name){return '<details class="uvgr-section" data-section="'+esc(key)+'" '+((detailsOpen.has(key)?detailsOpen.get(key):open)?"open":"")+'><summary>'+esc(name)+'</summary><div class="uvgr-section-body">'+content+'</div></details>';}
function field(label,p,{type="text",options=[],min,max,step,placeholder="",rows=3,compact=false}={}){
  const value=getPath(state,p);
  if(!GM())return '<div class="uvgr-read '+(compact?'compact':'')+'"><span>'+esc(label)+'</span><b>'+esc(val(value))+'</b></div>';
  const attr='data-path="'+pathAttr(p)+'" data-value-type="'+esc(type)+'" aria-label="'+esc(label)+'"';
  const name=compact?'<span class="uvgr-sr">'+esc(label)+'</span>':'<span>'+esc(label)+'</span>';
  let control;
  if(type==="textarea")control='<textarea '+attr+' rows="'+rows+'" placeholder="'+esc(placeholder)+'">'+esc(value)+'</textarea>';
  else if(type==="choice"||type==="boolean"){
    const items=type==="boolean"?[["","—"],["true","Yes"],["false","No"]]:[["","—"],...options.map(o=>Array.isArray(o)?o:[o,o])];
    control='<select '+attr+'>'+items.map(([v,l])=>'<option value="'+esc(v)+'" '+(String(value??"")===String(v)?"selected":"")+'>'+esc(l)+'</option>').join("")+'</select>';
  }else control='<input '+attr+' type="'+(type==="number"?"number":"text")+'" value="'+esc(value)+'" placeholder="'+esc(placeholder||(type==="number"?"—":""))+'" '+(min!==undefined?'min="'+min+'" ':'')+(max!==undefined?'max="'+max+'" ':'')+(step?'step="'+step+'" ':'')+'/>';
  return '<label class="uvgr-field '+(compact?"compact":"")+'">'+name+control+'</label>';
}
const grid=(cells,klass="")=>'<div class="uvgr-fields '+klass+'">'+cells.join("")+'</div>';
function cellField(label,p,schema){
  const type=schema.type==="text"?(schema.max>1000?"textarea":"text"):schema.type==="number"?"number":schema.type;
  return field(label,p,{type,options:schema.values,min:schema.min,max:schema.max,step:schema.integer===false?"any":undefined,compact:true,rows:2});
}
const COLUMN_NAMES={level_written:"Level",benefit_written:"Benefit",hit_written:"Hit",damage_written:"Damage",range_written:"Range",special_shock_written:"Special / Shock",ac_written:"AC",special_written:"Special",worn_box_checked:"Worn",encumbrance_written:"Enc",quantity_written:"Qty",note_written:"Notes",readied_box_checked:"Marked",tag_written:"Tag / tradition",prepared:"Prepared",mastered:"Mastered",capacity_sacks:"Capacity (sacks)",unit_value:"Unit value",characterId:"Character",sacks:"Sacks"};
function rowsTable(p,key,{label,columns}={}){
  const rows=getPath(state,p)||[],schema=ROW_SCHEMAS[key].fields,cols=columns||Object.keys(schema);
  const titleFor=k=>COLUMN_NAMES[k]||title(k);
  const head=cols.map(k=>'<th scope="col">'+esc(titleFor(k))+'</th>').join("")+(GM()?'<th scope="col"><span class="uvgr-sr">Actions</span></th>':"");
  const personal=["readied_items","stowed_items","stored_items","unassigned_items"].includes(key);
  const transfer=(i)=>personal?btn("To caravan","transfer-to-caravan",'data-array="'+pathAttr(p)+'" data-index="'+i+'"',"small"):key==="cargo"?btn("To character","transfer-to-character",'data-index="'+i+'"',"small"):"";
  const body=rows.map((row,i)=>'<tr>'+cols.map(k=>{
    if(k==="characterId"&&GM())return '<td>'+field("Character",[...p,i,k],{type:"choice",options:state.characters.map(c=>[c.id,c.identity.name]),compact:true})+'</td>';
    if(k==="characterId")return '<td>'+esc(state.characters.find(c=>c.id===row[k])?.identity.name||val(row[k]))+'</td>';
    return '<td>'+cellField(titleFor(k),[...p,i,k],schema[k])+'</td>';
  }).join("")+(GM()?'<td><div class="uvgr-row-actions">'+transfer(i)+btn("Remove","remove-row",'data-array="'+pathAttr(p)+'" data-index="'+i+'"',"small danger")+'</div></td>':"")+'</tr>').join("");
  return '<div class="uvgr-table-wrap"><table class="uvgr-table"><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>'+
    (rows.length?"":'<p class="uvgr-muted">No entries recorded.</p>')+
    (GM()?btn("Add "+(label||"entry"),"add-row",'data-array="'+pathAttr(p)+'" data-row="'+key+'"',"small"):"");
}
function summaryHTML(text,tag=""){return '<p class="uvgr-muted">'+esc(text)+(tag?' <b>'+esc(tag)+'</b>':"")+'</p>';}
function renderHeader(){
  const tabs=[["overview","Party overview"],["character","Character sheet"],["caravan","Caravan"]];
  if(GM())tabs.push(["updates","Scan updates"]);
  return '<div class="uvgr-sticky"><div class="uvgr-toolbar"><div><span class="uvgr-eyebrow">Rainbow Lands · register</span><p class="uvgr-muted">'+(GM()?"GM access · edit latest state":"Public · read only")+(updatedAt?" · Updated "+esc(new Date(updatedAt).toLocaleString()):"")+'</p></div>'+
    '<div class="uvgr-actions">'+btn("Refresh","refresh","","secondary")+(GM()?btn("Export JSON","export","","secondary")+btn(saving?"Saving…":"Save changes","save",'id="uvgr-save" '+(!canSave()?"disabled":""),"primary")+btn("Exit GM mode","exit-gm","","secondary"):'<a class="uvgr-btn primary" href="'+LOGIN+'">Edit as GM</a>')+'</div></div>'+
    '<nav class="uvgr-tabs" aria-label="Register pages">'+tabs.map(([k,label])=>'<button type="button" data-action="tab" data-tab="'+k+'" '+(activeTab===k?'aria-current="page" class="active"':"")+'>'+esc(label)+'</button>').join("")+'</nav>'+
    '<div id="uvgr-status" class="uvgr-status" role="status" aria-live="polite">'+esc(notice||(dirty?"Unsaved changes":state?"Saved register":"Not initialized"))+'</div></div>';
}
function stat(label,value){return '<div class="uvgr-stat"><span>'+esc(label)+'</span><strong>'+esc(val(value))+'</strong></div>';}
const totalLabel=(total,unit="")=>total.count===0?"—":total.known+(total.unknown?"+ ?":"")+(unit?" "+unit:"");
function overview(){
  const cards=state.characters.map(c=>{
    const d=deriveCharacter(c),n=c.review.filter(r=>!r.resolved).length;
    const known=SKILLS.filter(k=>c.skills[k]!==null&&c.skills[k]>=0).map(k=>k+"-"+c.skills[k]);
    return '<article class="uvgr-card"><div class="uvgr-card-top"><div><p class="uvgr-eyebrow">'+esc(c.identity.player||"Traveler")+'</p><h3>'+esc(c.identity.name)+'</h3><p>'+esc(c.class_record.name||"Class unrecorded")+' · '+esc(c.background.name||"Background unrecorded")+'</p></div>'+((GM()&&n)?'<span class="uvgr-badge">'+n+' review</span>':"")+'</div>'+
      '<div class="uvgr-statline">'+stat("Level",c.identity.level)+stat("HP",val(c.combat.current_hp)+" / "+val(c.combat.max_hp))+stat("AC",d.effective["combat.armor_class"])+stat("XP",c.identity.xp)+'</div>'+
      '<div class="uvgr-attributes">'+ATTRIBUTES.map(k=>'<div><small>'+esc(k.toUpperCase())+'</small><b>'+esc(val(c.attributes[k].score))+'</b></div>').join("")+'</div>'+
      '<p><strong>Foci:</strong> '+esc(c.foci.map(f=>f.name+(f.level_written?" "+f.level_written:"")).join(" · ")||"Not recorded")+'</p><p><strong>Trained skills:</strong> '+esc(known.join(", ")||"Not recorded")+'</p>'+
      '<p class="uvgr-muted">Readied '+esc(totalLabel(d.ready))+' / '+esc(val(d.effective.max_readied))+' Enc</p>'+
      btn(GM()?"Open character":"View character","open-character",'data-id="'+esc(c.id)+'"',"primary")+'</article>';
  }).join("");
  const d=deriveCaravan(state.caravan);
  const firstSave=GM()&&revision===0?'<div class="uvgr-section"><div class="uvgr-section-body"><h3>Initialize the campaign register</h3><p>All five digitized characters are ready to use. Save changes to initialize cloud storage. To include detailed scan provenance and private review flags, import your original (private) character seed first.</p><label class="uvgr-field"><span>Optional: original seed JSON</span><input type="file" id="uvgr-seed-file" accept=".json,application/json"></label></div></div>':"";
  return firstSave+'<div class="uvgr-overview-head"><div><h2>Party overview</h2><p class="uvgr-muted">Latest confirmed information, not a live combat tracker.</p></div>'+btn("Open caravan","tab",'data-tab="caravan"',"secondary")+'</div>'+
    '<div class="uvgr-party">'+cards+'</div>'+
    '<aside class="uvgr-caravan-summary"><h3>Caravan at a glance</h3><p>'+esc(state.caravan.location||"Location not recorded")+' → '+esc(state.caravan.destination||"Destination not recorded")+'</p><div class="uvgr-statline">'+stat("Capacity (sacks)",state.caravan.transport.length?totalLabel(d.cap):null)+stat("Recorded load",state.caravan.supplies.length||state.caravan.cargo.length?totalLabel({known:d.sup.known+d.cargo.known,unknown:d.sup.unknown+d.cargo.unknown}):null)+stat("Weeks of supply",d.supplyWeeks===null?null:d.supplyWeeks.toFixed(1))+'</div></aside>';
}
function derivedTable(c,i,d){
  const label=k=>k.startsWith("modifiers.")?attrName[k.split(".")[1]]+" modifier":k.startsWith("saves.")?title(k.split(".")[1])+" save":k==="combat.base_attack"?"Base attack":k==="combat.armor_class"?"Armor class":k==="max_readied"?"Max readied": "Max stowed";
  const rows=OVERRIDE_KEYS.map(k=>{
    const notation=k.startsWith("modifiers.")||k==="combat.base_attack"?signed:val;
    return '<tr><th scope="row">'+esc(label(k))+'</th><td data-written-key="'+esc(k)+'">'+esc(notation(d.written[k]))+'</td><td data-calc-key="'+esc(k)+'">'+esc(notation(d.calculated[k]))+'</td><td data-eff-key="'+esc(k)+'">'+esc(notation(d.effective[k]))+'</td>'+ (GM()?'<td>'+field(label(k)+" override",["characters",i,"overrides",k],{type:"number",min:k.startsWith("modifiers.")?-2:k==="combat.base_attack"?-20:0,max:k.startsWith("modifiers.")?3:100,compact:true})+'</td>':"")+'</tr>';
  }).join("");
  return '<p class="uvgr-muted">Written values are preserved. Effective values use the calculated result unless there is an explicit GM override; when calculation is unavailable, they fall back to the recorded value.</p><div class="uvgr-table-wrap"><table class="uvgr-table uvgr-derived"><thead><tr><th>Statistic</th><th>Recorded</th><th>Calculated</th><th>Effective</th>'+(GM()?'<th>Override</th>':"")+'</tr></thead><tbody>'+rows+'</tbody></table></div>'+
    (GM()?field("Override reason",["characters",i,"override_notes"],{type:"textarea",rows:2}):"")+'<div id="uvgr-warnings">'+warningsHTML(d.warnings)+'</div>';
}
const warningsHTML=warnings=>warnings.length?'<div class="uvgr-warning"><strong>Review flags</strong><ul>'+warnings.map(w=>'<li>'+esc(w)+'</li>').join("")+'</ul></div>':'<p class="uvgr-muted">No calculated warnings.</p>';
function character(){
  const i=Math.max(0,state.characters.findIndex(c=>c.id===selectedId)),c=state.characters[i];
  if(!c)return '<p>No characters recorded yet.</p>';
  selectedId=c.id;
  const p=["characters",i],f=(label,keys,opts)=>field(label,[...p,...keys],opts),n=(label,keys,min=0,max=1000)=>f(label,keys,{type:"number",min,max}),t=(label,keys)=>f(label,keys,{type:"textarea"}),d=deriveCharacter(c);
  const identity=grid([f("Character name",["identity","name"]),f("Alias",["identity","alias"]),f("Player initial",["identity","player"]),f("Homeland",["identity","homeland"]),f("Occupation",["identity","occupation"]),f("Species",["identity","species"]),n("Level",["identity","level"],1,10),n("XP",["identity","xp"],0,1000000),f("Background",["background","name"]),f("Class",["class_record","name"])])+grid([t("Goal",["identity","goal"]),t("Description",["identity","description"]),t("Background details",["background","details"]),t("Class benefits",["class_record","benefits"])]);
  const attributes='<div class="uvgr-attribute-grid">'+ATTRIBUTES.map(k=>'<div class="uvgr-attr">'+n(attrName[k],["attributes",k,"score"],3,18)+n("Recorded modifier",["attributes",k,"modifier_written"],-2,3)+'</div>').join("")+'</div>';
  const combat=grid(SAVES.map(k=>n(title(k)+" save (recorded)",["saves",k],1,30)).concat(COMBAT.map(k=>n(title(k),["combat",k],["base_attack","melee_bonus","ranged_bonus","initiative"].includes(k)?-30:0))));
  const skill=grid(SKILLS.map(k=>n(k,["skills",k],-1,4)),"uvgr-skill-grid")+grid([n("Skill points",["skill_points"],0,100000)]);
  const review=GM()?section("Original scan & review queue",'<p class="uvgr-muted">'+esc(c.source.file||"No source file recorded")+(c.source.pdf_page?" · page "+c.source.pdf_page:"")+'</p>'+
      (c.review.length?'<div class="uvgr-review-list">'+c.review.map((r,j)=>'<article class="uvgr-review-item '+(r.resolved?"resolved":"")+'"><div><span class="uvgr-badge">'+esc(r.kind)+'</span> <b>'+esc(r.field||"Source note")+'</b>'+(r.location?'<p class="uvgr-muted">'+esc(r.location)+'</p>':"")+(r.reading?'<p>Reading: <b>'+esc(r.reading)+'</b></p>':"")+'<p>'+esc(r.reason)+'</p>'+(r.reference?'<small>'+esc(r.reference)+'</small>':"")+'</div>'+f("Resolved",["review",j,"resolved"],{type:"boolean"})+'</article>').join("")+'</div>':'<p>No original review items.</p>'),false):"";
  return '<div class="uvgr-character-heading"><div><label class="uvgr-field"><span>Character</span><select id="uvgr-character-select">'+state.characters.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===c.id?"selected":"")+'>'+esc(x.identity.name)+'</option>').join("")+'</select></label></div>'+btn("Download fillable PDF","pdf","","secondary")+'</div>'+
    '<h2 class="uvgr-character-name">'+esc(c.identity.name)+'</h2>'+
    '<div class="uvgr-statline uvgr-character-stats">'+stat("Effective AC",d.effective["combat.armor_class"])+stat("Recorded XP",c.identity.xp)+stat("Readied Enc",totalLabel(d.ready)+" / "+val(d.effective.max_readied))+stat("Stowed Enc",totalLabel(d.stowed)+" / "+val(d.effective.max_stowed))+'</div>'+
    section("Identity & class",identity)+section("Attributes & combat",attributes+combat)+section("Rules calculations & overrides",derivedTable(c,i,d))+
    section("Skills",'<p class="uvgr-muted">Blank = unknown; −1 = explicitly untrained; 0 = trained.</p>'+(d.polymath?'<p class="uvgr-warning">Polymath: for non-combat skill checks, treat ranks below ' + (d.polymath-1) + ' as ' + (d.polymath-1) + '. Actual trained ranks are not changed.</p>':"")+skill)+
    section("Foci",rowsTable([...p,"foci"],"foci",{label:"focus"}))+
    section("Weapons & armor",'<h4>Weapons</h4>'+rowsTable([...p,"weapons"],"weapons",{label:"weapon"})+'<h4>Armor</h4>'+rowsTable([...p,"armor"],"armor",{label:"armor"}))+
    section("Personal inventory",'<p class="uvgr-muted">Use WWN Enc values for personal inventory; list weights are entered as row totals. The weapon/armor reference rows do not add a second copy to the readied list.</p><h4>Readied</h4>'+rowsTable([...p,"readied_items"],"readied_items",{label:"readied item"})+grid([n("Max readied (recorded)",["max_readied_written"])])+
      '<h4>Stowed</h4>'+rowsTable([...p,"stowed_items"],"stowed_items",{label:"stowed item"})+'<h4>Stored</h4>'+rowsTable([...p,"stored_items"],"stored_items",{label:"stored item"})+'<h4>Other / unassigned</h4>'+rowsTable([...p,"unassigned_items"],"unassigned_items",{label:"item"})+
      '<h4>Ammunition</h4>'+grid([n("Quantity",["ammunition","quantity"]),n("Marked shots",["ammunition","marked_shots"]),f("Type / notes",["ammunition","type_notes"])]),false)+
    section("Wealth & magic",grid([n("GP",["wealth","gp"],0,1000000),n("SP",["wealth","sp"],0,1000000),n("CP",["wealth","cp"],0,1000000),t("Other wealth / cash",["wealth","other"])])+
      '<h4>Spells</h4>'+rowsTable([...p,"spells"],"spells",{label:"spell"})+'<h4>Magical arts / techniques</h4>'+rowsTable([...p,"magical_arts"],"magical_arts",{label:"art"})+grid([n("Current Effort",["effort","current"]),n("Maximum Effort",["effort","max"])]),false)+
    section("Travel & other notes",grid([t("Goals",["goals"]),t("Notes",["notes"]),t("Projects",["projects"]),n("Renown",["renown"]),t("Languages",["languages"])])+'<h4>Mount</h4>'+grid([f("Name",["mount","name"]),f("Type",["mount","type"]),n("AC",["mount","ac"]),n("HP",["mount","hp"]),n("Morale",["mount","morale"]),f("Speed",["mount","speed"]),n("Capacity",["mount","capacity"]),t("Attack",["mount","attack"]),t("Gear",["mount","gear"])])+'<h4>Allies & enemies</h4>'+rowsTable([...p,"allies_enemies"],"allies_enemies",{label:"contact"})+(GM()?t("GM-only notes",["gm_notes"]):""),false)+review;
}
function caravan(){
  const c=state.caravan,p=["caravan"],f=(label,k,opts)=>field(label,[...p,k],opts),d=deriveCaravan(c);
  return '<h2>Caravan management</h2><p class="uvgr-muted">UVG sacks, travel weeks and shared finances. This is separate from each character’s WWN personal encumbrance.</p>'+
    '<div class="uvgr-statline uvgr-caravan-stats">'+stat("Capacity (sacks)",c.transport.length?totalLabel(d.cap):null)+stat("Supply + cargo",c.supplies.length||c.cargo.length?totalLabel({known:d.sup.known+d.cargo.known,unknown:d.sup.unknown+d.cargo.unknown}):null)+stat("Free (recorded)",d.remaining)+stat("Supply weeks",d.supplyWeeks===null?null:d.supplyWeeks.toFixed(1))+stat("Fuel weeks",d.fuelWeeks===null?null:d.fuelWeeks.toFixed(1))+'</div>'+
    (d.remaining!==null&&d.remaining<0?'<p class="uvgr-warning">Caravan exceeds recorded capacity.</p>':"")+
    section("Journey & campaign rules",grid([f("Current location","location"),f("Next destination","destination"),f("In-world date / week","inWorldDate"),f("Route notes","routeNotes",{type:"textarea"}),field("Currency",["rules","currency"],{placeholder:"e.g. cash"}),field("Magic model",["rules","magicModel"],{type:"choice",options:["Traditions","Album Magic","Other"]})]))+
    section("Travelers & roles",'<h4>PC roles</h4>'+rowsTable([...p,"roles"],"roles",{label:"role"})+'<h4>Hirelings and other travelers</h4>'+rowsTable([...p,"travelers"],"travelers",{label:"traveler"}))+
    section("Vehicles & mounts",rowsTable([...p,"transport"],"transport",{label:"transport"}))+
    section("Supplies",'<p class="uvgr-muted">UVG baseline: one supply sack per human per week; mount consumption depends on terrain, and fueled vehicles use fuel. Enter the actual weekly consumption for the current route. Blank = not established.</p>'+grid([f("Weekly supply use (sacks)","weeklySupplyUse",{type:"number",min:0,step:"any"}),f("Weekly fuel use (sacks)","weeklyFuelUse",{type:"number",min:0,step:"any"})])+rowsTable([...p,"supplies"],"supplies",{label:"supply"}))+
    section("Cargo",rowsTable([...p,"cargo"],"cargo",{label:"cargo"}))+
    section("Shared finances",'<h4>Cash</h4>'+rowsTable([...p,"sharedCash"],"sharedCash",{label:"balance"})+'<h4>Debts / obligations</h4>'+rowsTable([...p,"obligations"],"obligations",{label:"obligation"}))+
    section("Notes",f("Shared notes","notes",{type:"textarea"})+(GM()?f("GM-only notes","gm_notes",{type:"textarea"}):""),false);
}
function displayPatch(v){return v===null?"(blank)":typeof v==="object"?JSON.stringify(v,null,2):String(v);}
function updates(){
  const example={schemaVersion:1,changes:[{characterId:state.characters[0]?.id||"character-id",path:"identity.xp",before:state.characters[0]?.identity.xp??null,after:4,source:"scan page 1, XP box",confidence:"high"}]};
  const entries=scanEntries.length?'<h3>Review proposed changes</h3><p class="uvgr-muted">Choose only confirmed edits. A stale before-value cannot be applied; re-extract or edit it manually. Applying creates a draft; Save persists it.</p><div class="uvgr-patches">'+scanEntries.map(e=>'<article class="uvgr-patch '+(!e.matches?"stale":"")+'"><label><input type="checkbox" data-patch-index="'+e.index+'" '+(!e.matches?"disabled":"")+'> <b>'+esc(e.target==="caravan"?"Caravan":state.characters.find(c=>c.id===e.target)?.identity.name||e.target)+' / '+esc(e.path)+'</b></label><p>'+esc(e.source||"No scan source given")+' · '+esc(e.confidence||"confidence unspecified")+'</p><div class="uvgr-patch-values"><div><small>Current</small><pre>'+esc(displayPatch(e.current))+'</pre></div><div><small>Proposed</small><pre>'+esc(displayPatch(e.after))+'</pre></div></div>'+(!e.matches?'<p class="uvgr-warning">Stale proposal: expected '+esc(displayPatch(e.before))+'</p>':"")+'</article>').join("")+'</div><div class="uvgr-actions">'+btn("Select high-confidence matches","select-patches","","secondary")+btn("Apply selected changes to draft","apply-patch","","primary")+'</div>':'';
  return '<h2>Scan-assisted updates</h2><p>Use a scanned-sheet transcription to prepare a JSON change proposal. It is never saved automatically. Compare each old and new value, then approve only the reliable entries.</p><div class="uvgr-section"><div class="uvgr-section-body"><label class="uvgr-field"><span>Choose proposal JSON</span><input type="file" id="uvgr-patch-file" accept=".json,application/json"></label><label class="uvgr-field"><span>Or paste the proposed changes</span><textarea rows="9" id="uvgr-patch-text" spellcheck="false">'+esc(patchText)+'</textarea></label><div class="uvgr-actions">'+btn("Preview changes","review-patch","","primary")+btn("Copy example","patch-example",'data-example="'+esc(JSON.stringify(example,null,2))+'"',"secondary")+'</div><p class="uvgr-muted">Patch format: a schemaVersion of 1 and changes with characterId (or target: caravan), path, before, after, optional source and confidence. To update a list, include its complete before and after arrays. Null means explicit clearing; it requires review.</p></div></div>'+entries+
    '<details class="uvgr-section" '+(detailsOpen.get("restore")?"open":"")+' data-section="restore"><summary>Import / restore full register</summary><div class="uvgr-section-body"><p>Import the original digitization seed or a previously exported backup. Review the proposed full replacement before saving. Export the current state first if needed.</p><label class="uvgr-field"><span>Seed or backup JSON</span><input type="file" id="uvgr-seed-file" accept=".json,application/json"></label></div></details>';
}
function initial(){
  if(loadError)return '<div class="uvgr-empty"><span class="uvgr-eyebrow">'+(editingRequested?"GM access":"Campaign register")+'</span><h2>'+esc(loadError.title)+'</h2><p>'+esc(loadError.description)+'</p><div class="uvgr-actions">'+(editingRequested?'<a class="uvgr-btn primary" href="'+LOGIN+'">Sign in as GM</a><a class="uvgr-btn secondary" href="'+PAGE+'">Return to public view</a>':"")+btn("Retry","refresh","","secondary")+'</div></div>';
  if(!state){
    if(!GM())return '<div class="uvgr-empty"><h2>Register not initialized</h2><p>The GM will import the party’s digitized sheets. Viewing will not require a sign-in.</p><div class="uvgr-actions"><a class="uvgr-btn primary" href="'+LOGIN+'">Edit as GM</a>'+btn("Refresh","refresh","","secondary")+'</div></div>';
    return '<div class="uvgr-empty"><span class="uvgr-eyebrow">GM setup</span><h2>Import the five character records</h2><p>Choose the private digitization seed (uvg-character-seed.json). Player names are converted to first initials. Review the imported data and save once to initialize the register.</p><label class="uvgr-field"><span>Character seed or backup</span><input type="file" id="uvgr-seed-file" accept=".json,application/json"></label><div class="uvgr-status" role="status">'+esc(notice)+'</div><a class="uvgr-btn secondary" href="'+PAGE+'">Return to public view</a></div>';
  }
  return renderHeader()+'<div class="uvgr-panel">'+(activeTab==="overview"?overview():activeTab==="character"?character():activeTab==="caravan"?caravan():GM()?updates():overview())+'</div>';
}
function render(){
  if(!ROOT)return;
  for(const d of ROOT.querySelectorAll("details[data-section]"))detailsOpen.set(d.dataset.section,d.open);
  ROOT.innerHTML=initial();
}
function updateStatus(message=""){
  notice=message;const status=$("#uvgr-status");if(status)status.textContent=message||(saving?"Saving…":dirty?"Unsaved changes":"Saved register");
  const save=$("#uvgr-save");if(save){save.disabled=!canSave();save.textContent=saving?"Saving…":"Save changes";}
}
function markDirty(){dirty=true;updateStatus();}
function refreshDerived(){
  if(activeTab==="character"){
    const c=state.characters.find(x=>x.id===selectedId);if(!c)return;const d=deriveCharacter(c);
    for(const n of ROOT.querySelectorAll("[data-written-key]")){const k=n.dataset.writtenKey;n.textContent=(k.startsWith("modifiers.")||k==="combat.base_attack"?signed:val)(d.written[k]);}
    for(const n of ROOT.querySelectorAll("[data-calc-key]")){const k=n.dataset.calcKey;n.textContent=(k.startsWith("modifiers.")||k==="combat.base_attack"?signed:val)(d.calculated[k]);}
    for(const n of ROOT.querySelectorAll("[data-eff-key]")){const k=n.dataset.effKey;n.textContent=(k.startsWith("modifiers.")||k==="combat.base_attack"?signed:val)(d.effective[k]);}
    const summary=$(".uvgr-character-stats");if(summary)summary.innerHTML=stat("Effective AC",d.effective["combat.armor_class"])+stat("Recorded XP",c.identity.xp)+stat("Readied Enc",totalLabel(d.ready)+" / "+val(d.effective.max_readied))+stat("Stowed Enc",totalLabel(d.stowed)+" / "+val(d.effective.max_stowed));
    const warnings=$("#uvgr-warnings");if(warnings)warnings.innerHTML=warningsHTML(d.warnings);
  }
  if(activeTab==="caravan"){
    const c=state.caravan,d=deriveCaravan(c),group=$(".uvgr-caravan-stats");
    if(group)group.innerHTML=stat("Capacity (sacks)",c.transport.length?totalLabel(d.cap):null)+stat("Supply + cargo",c.supplies.length||c.cargo.length?totalLabel({known:d.sup.known+d.cargo.known,unknown:d.sup.unknown+d.cargo.unknown}):null)+stat("Free (recorded)",d.remaining)+stat("Supply weeks",d.supplyWeeks===null?null:d.supplyWeeks.toFixed(1))+stat("Fuel weeks",d.fuelWeeks===null?null:d.fuelWeeks.toFixed(1));
  }
}
async function load(){
  try{
    const response=await fetch(API,{credentials:editingRequested?"same-origin":"omit",cache:"no-store"});
    if(!response.headers.get("content-type")?.includes("application/json")){
      loadError=editingRequested?{title:"Sign in as GM",description:"Use your existing GM sign-in to edit the register."}:{title:"Could not open the register",description:"The public endpoint should not require authentication. Check its deployment configuration."};render();return;
    }
    const result=await response.json();
    if(!response.ok){
      loadError={title:response.status===503?"Register setup or storage unavailable":editingRequested?"Sign in as GM":"Could not open the register",description:result.error||"The campaign register could not be opened."};render();return;
    }
    ({role,revision,updatedAt,state}=result);dirty=false;loadError=null;notice=revision===0?(GM()?"Prepared roster loaded. Save to initialize the cloud register, or import the full source seed for private review notes.":"Showing the prepared roster before the first GM save."):"";scanPatch=null;scanEntries=[];
    if(state&&!state.characters.some(c=>c.id===selectedId))selectedId=state.characters[0]?.id;render();
  }catch{loadError={title:"Could not open the register",description:editingRequested?"Check your connection and sign in again.":"Check your connection and retry."};render();}
}
async function save(){
  if(!canSave())return;
  const errors=validateState(state);
  if(errors.length){updateStatus("Check the following before saving: "+errors.slice(0,4).join("; "));return;}
  saving=true;updateStatus();
  const sent=JSON.stringify(state);
  try{
    const response=await fetch(ADMIN_API,{method:"PUT",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({revision,state})});
    const result=await response.json();
    if(!response.ok){updateStatus(result.error+(result.details?.length?" "+result.details.slice(0,4).join("; "):""));return;}
    revision=result.revision;updatedAt=result.updatedAt;
    // A GM might type while a request is in flight. Keep newer local edits.
    if(JSON.stringify(state)===sent){state=result.state;dirty=false;}else dirty=true;
    notice=dirty?"Saved prior draft; newer edits remain unsaved.":"Saved successfully.";
    scanEntries=[];scanPatch=null;render();
  }catch{updateStatus("Could not confirm save. Keep this tab open, export a backup, and retry after checking the connection.");}
  finally{saving=false;updateStatus(notice);}
}
function downloadJSON(){
  const blob=new Blob([JSON.stringify(state,null,2)+"\n"],{type:"application/json"});
  const link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download="uvg-campaign-current.json";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
async function importFile(file){
  if(!GM()||!file)return;
  try{
    if(file.size>1000000)throw Error("Import file is too large.");
    const imported=importSeed(JSON.parse(await file.text()));
    if(state&&(revision!==0||dirty)&&!window.confirm("Replace the current draft with "+imported.characters.length+" imported character records and caravan data? Nothing is saved until you press Save."))return;
    state=imported;selectedId=state.characters[0]?.id;dirty=true;activeTab="overview";notice="Imported "+state.characters.length+" characters into draft. Review, then Save changes.";scanPatch=null;scanEntries=[];render();
  }catch(error){notice="Import could not be read: "+error.message;render();}
}
function patchPreview(){
  if(!GM()||!state)return;
  try{patchText=$("#uvgr-patch-text")?.value??patchText;scanPatch=JSON.parse(patchText);scanEntries=reviewPatch(state,scanPatch);notice=scanEntries.length+" proposals ready for review.";render();}
  catch(error){scanPatch=null;scanEntries=[];notice="Proposal invalid: "+error.message;render();}
}
function handleInput(e){
  const n=e.target;
  if(n.id==="uvgr-patch-text"){patchText=n.value;return;}
  if(!GM()||!n.dataset.path||!state)return;
  const p=JSON.parse(n.dataset.path);
  let value=n.value;
  if(value==="")value=null;
  else if(n.dataset.valueType==="number")value=Number(value);
  else if(n.dataset.valueType==="boolean")value=value==="true";
  if(p.at(-2)==="identity"&&p.at(-1)==="player"){value=playerInitial(value);n.value=value??"";}
  setPath(state,p,value);markDirty();refreshDerived();
}
async function handleChange(e){
  const n=e.target;
  if(n.dataset.path&&n.tagName==="SELECT")handleInput(e);
  if(n.id==="uvgr-character-select"){selectedId=n.value;render();}
  if(n.id==="uvgr-seed-file")await importFile(n.files?.[0]);
  if(n.id==="uvgr-patch-file"&&GM()&&n.files?.[0]){
    if(n.files[0].size>1000000){updateStatus("Proposal file too large.");return;}
    patchText=await n.files[0].text();const textbox=$("#uvgr-patch-text");if(textbox)textbox.value=patchText;patchPreview();
  }
}
async function handleClick(e){
  const n=e.target.closest("[data-action]");if(!n||n.disabled)return;
  const a=n.dataset.action;
  if(a==="refresh"){if(!dirty||window.confirm("Discard unsaved local changes and refresh?"))await load();return;}
  if(a==="exit-gm"){if(!dirty||window.confirm("Discard unsaved changes and return to the public register?")){dirty=false;window.location.assign(PAGE);}return;}
  if(a==="tab"){activeTab=n.dataset.tab;render();return;}
  if(a==="open-character"){selectedId=n.dataset.id;activeTab="character";render();return;}
  if(a==="pdf"){
    const c=state.characters.find(x=>x.id===selectedId);if(c){updateStatus("Preparing PDF…");try{await downloadCharacterPdf(c);updateStatus("PDF downloaded.");}catch(error){updateStatus("PDF export failed: "+error.message);}}
    return;
  }
  if(!GM())return;
  if(a==="save")return save();
  if(a==="export")return downloadJSON();
  if(a==="add-row"){const path=JSON.parse(n.dataset.array);getPath(state,path).push(emptyRow(n.dataset.row));markDirty();render();return;}
  if(a==="remove-row"){if(window.confirm("Remove this row from the unsaved draft?")){getPath(state,JSON.parse(n.dataset.array)).splice(Number(n.dataset.index),1);markDirty();render();}return;}
  if(a==="transfer-to-caravan"){
    const p=JSON.parse(n.dataset.array);
    if(window.confirm("Move this entire inventory row to caravan cargo? Its sack weight will remain blank until you enter it.")){
      try{state=movePersonalToCaravan(state,state.characters[p[1]].id,p[2],Number(n.dataset.index));markDirty();notice="Moved to caravan in draft. Enter its sack weight and save.";render();}catch(error){updateStatus(error.message);}
    }return;
  }
  if(a==="transfer-to-character"){
    const dialog=document.createElement("dialog");dialog.className="uvgr-transfer-dialog";
    dialog.innerHTML='<form method="dialog"><h3>Move cargo to a character</h3><p>The whole row moves. Personal Enc remains blank until you enter it.</p><label class="uvgr-field"><span>Character</span><select name="character">'+state.characters.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.identity.name)+'</option>').join("")+'</select></label><label class="uvgr-field"><span>Destination</span><select name="destination"><option value="stowed_items">Stowed</option><option value="readied_items">Readied</option><option value="stored_items">Stored</option><option value="unassigned_items">Other</option></select></label><div class="uvgr-actions"><button class="uvgr-btn secondary" value="cancel">Cancel</button><button class="uvgr-btn primary" value="move">Move</button></div></form>';
    ROOT.append(dialog);dialog.addEventListener("close",()=>{
      if(dialog.returnValue==="move"){
        try{state=moveCaravanToPersonal(state,Number(n.dataset.index),dialog.querySelector('[name="character"]').value,dialog.querySelector('[name="destination"]').value);markDirty();notice="Moved to character in draft. Enter personal Enc and save.";dialog.remove();render();return;}catch(error){updateStatus(error.message);}
      }dialog.remove();
    });dialog.showModal();return;
  }
  if(a==="review-patch")return patchPreview();
  if(a==="patch-example"){patchText=n.dataset.example;const t=$("#uvgr-patch-text");if(t)t.value=patchText;updateStatus("Example inserted. Replace it with actual scan values before applying.");return;}
  if(a==="select-patches"){for(const cb of ROOT.querySelectorAll("[data-patch-index]")){const e=scanEntries[Number(cb.dataset.patchIndex)];cb.checked=e.matches&&e.after!==null&&String(e.confidence||"").toLowerCase()==="high";}return;}
  if(a==="apply-patch"){
    try{
      const checked=[...ROOT.querySelectorAll("[data-patch-index]:checked")].map(n=>Number(n.dataset.patchIndex));
      if(!checked.length){updateStatus("Select at least one change to apply.");return;}
      state=applyReviewedPatch(state,scanPatch,checked);dirty=true;scanEntries=[];scanPatch=null;notice=checked.length+" changes applied to draft. Save after review.";render();
    }catch(error){updateStatus(error.message);}
  }
}
if(ROOT){
  ROOT.addEventListener("input",handleInput);
  ROOT.addEventListener("change",handleChange);
  ROOT.addEventListener("click",handleClick);
  window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue="";}});
  load();
}
