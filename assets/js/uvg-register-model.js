// Shared by the browser and Netlify function. No private campaign data.
export const ATTRIBUTES = ["str", "dex", "con", "int", "wis", "cha"];
export const SKILLS = ["Administer","Connect","Convince","Craft","Exert","Heal","Know","Lead","Magic","Notice","Perform","Pray","Punch","Ride","Sail","Shoot","Sneak","Stab","Survive","Trade","Work"];
export const SAVES = ["physical","evasion","mental","luck"];
export const COMBAT = ["base_attack","armor_class","melee_bonus","ranged_bonus","initiative","system_strain","current_hp","max_hp"];
const text = (max = 1000) => ({ type: "text", max });
const num = (min = 0, max = 1000000, integer = true) => ({ type: "number", min, max, integer });
const bool = { type: "boolean" };
const list = (row, max = 100) => ({ type: "array", row, max });
const obj = (fields) => ({ type: "object", fields });
const choice = (...values) => ({ type: "choice", values });
const fields = (names, schema) => Object.fromEntries(names.map(k => [k,schema]));
const str = text(300);
const long = text(5000);
const count = num(0,1000000,true);
const sacks = num(0,1000000,false);
const attr = obj({score:num(3,18),modifier_written:num(-2,3)});
export const ROW_SCHEMAS = {
  foci:obj({name:str,level_written:num(1,2),benefit_written:long}),
  weapons:obj({name:str,hit_written:str,damage_written:str,range_written:str,special_shock_written:long}),
  armor:obj({name:str,ac_written:str,special_written:long,worn_box_checked:bool,encumbrance_written:sacks}),
  readied_items:obj({name:str,encumbrance_written:sacks,quantity_written:count,note_written:long,readied_box_checked:bool}),
  stowed_items:obj({name:str,encumbrance_written:sacks,quantity_written:count,note_written:long}),
  stored_items:obj({name:str,quantity_written:count,note_written:long}),
  unassigned_items:obj({name:str,encumbrance_written:sacks,quantity_written:count,note_written:long}),
  spells:obj({name:str,tag_written:str,note_written:long,prepared:bool,mastered:bool}),
  magical_arts:obj({name:str,note_written:long}),
  allies_enemies:obj({name:str,location:str,status:str}),
  transport:obj({name:str,type:str,capacity_sacks:sacks,condition:str,status:str,notes:long}),
  travelers:obj({name:str,role:str,count:count,notes:long}),
  supplies:obj({name:str,kind:choice("Supplies","Fuel","Other"),sacks,carrier:str,notes:long}),
  cargo:obj({name:str,quantity:sacks,unit:str,sacks,carrier:str,unit_value:sacks,currency:str,notes:long}),
  sharedCash:obj({currency:str,amount:sacks}),
  obligations:obj({name:str,amount:sacks,currency:str,notes:long}),
  roles:obj({characterId:str,primary:str,backup:str})
};
const reviewRow=obj({id:str,kind:choice("uncertainty","rules"),field:str,location:str,reading:long,reason:long,confidence:str,reference:str,resolved:bool});
const SOURCE_SCHEMA=obj({file:str,pdf_page:num(1,1000),source_sha256:str});
export const OVERRIDE_KEYS = [
  ...ATTRIBUTES.map(k=>"modifiers."+k), ...SAVES.map(k=>"saves."+k),
  "combat.base_attack","combat.armor_class","max_readied","max_stowed"
];
const overrideFields = Object.fromEntries(OVERRIDE_KEYS.map(k => [k,k.startsWith("modifiers.")?num(-2,3):k==="combat.base_attack"?num(-20,30):num(0,100)]));
const CHARACTER_FIELDS = {
  id:str,
  identity:obj({name:str,player:str,level:num(1,10),xp:count,homeland:str,occupation:str,species:str,goal:long,description:long,alias:str}),
  background:obj({name:str,details:long}),
  class_record:obj({name:str,benefits:long}),
  attributes:obj(fields(ATTRIBUTES,attr)),
  saves:obj(fields(SAVES,num(1,30))),
  combat:obj(Object.fromEntries(COMBAT.map(k=>[k,["base_attack","melee_bonus","ranged_bonus","initiative"].includes(k)?num(-30,30):num(0,1000)]))),
  skills:obj(fields(SKILLS,num(-1,4))),
  skill_points:count,
  foci:list(ROW_SCHEMAS.foci),weapons:list(ROW_SCHEMAS.weapons),armor:list(ROW_SCHEMAS.armor),
  readied_items:list(ROW_SCHEMAS.readied_items),stowed_items:list(ROW_SCHEMAS.stowed_items),
  stored_items:list(ROW_SCHEMAS.stored_items),unassigned_items:list(ROW_SCHEMAS.unassigned_items),
  max_readied_written:sacks,
  ammunition:obj({marked_shots:count,type_notes:str,quantity:count}),
  wealth:obj({gp:sacks,sp:sacks,cp:sacks,other:long}),
  spells:list(ROW_SCHEMAS.spells),magical_arts:list(ROW_SCHEMAS.magical_arts),
  effort:obj({current:count,max:count}),
  mount:obj({name:str,type:str,ac:count,hp:count,morale:count,speed:str,capacity:sacks,attack:long,gear:long}),
  goals:long,notes:long,gm_notes:long,projects:long,renown:count,languages:long,
  allies_enemies:list(ROW_SCHEMAS.allies_enemies),
  overrides:obj(overrideFields),override_notes:long,
  source:SOURCE_SCHEMA,review:list(reviewRow,200),
};
export const CHARACTER_SCHEMA=obj(CHARACTER_FIELDS);
export const CARAVAN_SCHEMA=obj({
  location:str,destination:str,inWorldDate:str,routeNotes:long,
  weeklySupplyUse:sacks,weeklyFuelUse:sacks,
  roles:list(ROW_SCHEMAS.roles),transport:list(ROW_SCHEMAS.transport),travelers:list(ROW_SCHEMAS.travelers),
  supplies:list(ROW_SCHEMAS.supplies),cargo:list(ROW_SCHEMAS.cargo),sharedCash:list(ROW_SCHEMAS.sharedCash),
  obligations:list(ROW_SCHEMAS.obligations),notes:long,gm_notes:long
});
export const STATE_SCHEMA=obj({
  schemaVersion:num(1,1),campaignId:text(100),
  rules:obj({magicModel:choice("Traditions","Album Magic","Other"),currency:str}),
  characters:list(CHARACTER_SCHEMA,30),caravan:CARAVAN_SCHEMA
});
export function empty(schema) {
  if(schema.type==="object")return Object.fromEntries(Object.entries(schema.fields).map(([k,v])=>[k,empty(v)]));
  if(schema.type==="array")return [];
  return schema.type==="boolean"?null:null;
}
export function newState(){
  return {...empty(STATE_SCHEMA),schemaVersion:1,campaignId:"uvg-wwn"};
}
export function emptyRow(key) {if(!ROW_SCHEMAS[key])throw Error("Unknown row type");return empty(ROW_SCHEMAS[key]);}
const isObject=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const own=(o,key)=>Object.prototype.hasOwnProperty.call(o,key);
const idOK=v=>typeof v==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(v);
const clone=v=>structuredClone(v);
export function playerInitial(name){
  if(typeof name!=="string")return null;
  const match=name.trim().match(/\p{L}/u);
  return match?Array.from(match[0].toUpperCase())[0]:null;
}
export function initialOnlyState(state){
  const result=clone(state);
  for(const c of result.characters)c.identity.player=playerInitial(c.identity.player);
  return result;
}
export function schemaErrors(value,schema,path="",errors=[]){
  const at=path||"state";
  if(value===undefined){errors.push(at+" is missing");return errors;}
  if(value===null){if(schema.type==="object"||schema.type==="array")errors.push(at+" cannot be null");return errors;}
  if(schema.type==="object"){
    if(!isObject(value)){errors.push(at+" must be an object");return errors;}
    for(const key of Object.keys(value))if(!own(schema.fields,key))errors.push(at+" has unknown field "+key);
    for(const [key,child] of Object.entries(schema.fields)){
      if(!own(value,key)){errors.push(at+"."+key+" is missing");continue;}
      schemaErrors(value[key],child,path?path+"."+key:key,errors);
    }
  } else if(schema.type==="array"){
    if(!Array.isArray(value)||value.length>schema.max){errors.push(at+" must be a list of at most "+schema.max+" entries");return errors;}
    value.forEach((v,i)=>schemaErrors(v,schema.row,at+"["+i+"]",errors));
  } else if(schema.type==="number"){
    if(typeof value!=="number"||!Number.isFinite(value)||value<schema.min||value>schema.max||(schema.integer&&!Number.isInteger(value)))errors.push(at+" must be "+(schema.integer?"an integer":"a number")+" between "+schema.min+" and "+schema.max);
  } else if(schema.type==="text"){
    if(typeof value!=="string"||value.length>schema.max)errors.push(at+" must be text of at most "+schema.max+" characters");
  } else if(schema.type==="boolean"){
    if(typeof value!=="boolean")errors.push(at+" must be true, false, or null");
  } else if(schema.type==="choice"){
    if(!schema.values.includes(value))errors.push(at+" must be one of "+schema.values.join(", "));
  }
  return errors;
}
export function validateState(state){
  const errors=schemaErrors(state,STATE_SCHEMA);
  if(errors.length)return errors;
  if(state.schemaVersion!==1||state.campaignId!=="uvg-wwn")errors.push("Unsupported campaign or schema version");
  const ids=new Set();
  for(const c of state.characters){
    if(!idOK(c.id)||ids.has(c.id))errors.push("Character IDs must be unique and stable");
    ids.add(c.id);
    if(!c.identity.name?.trim())errors.push("Every character needs a name");
    const reviews=new Set();
    for(const r of c.review){if(!idOK(r.id)||reviews.has(r.id))errors.push("Review IDs must be unique per character");reviews.add(r.id);}
  }
  for(const r of state.caravan.roles)if(r.characterId!==null&&!ids.has(r.characterId))errors.push("Caravan role refers to an unknown character");
  return errors;
}
function adapt(value,schema){
  const blank=empty(schema);
  if(value===undefined||value===null)return blank;
  if(schema.type==="object")return Object.fromEntries(Object.entries(schema.fields).map(([k,v])=>[k,adapt(value[k],v)]));
  if(schema.type==="array")return Array.isArray(value)?value.map(v=>adapt(v,schema.row)):blank;
  if(schema.type==="text")return typeof value==="number"?String(value):typeof value==="string"?value.slice(0,schema.max):blank;
  return value;
}
export function importSeed(raw){
  if(!isObject(raw)||!Array.isArray(raw.characters))throw Error("This file is not a character seed or campaign backup.");
  if(raw.schemaVersion===1){
    const errors=validateState(raw);if(errors.length)throw Error(errors.slice(0,8).join("; "));return initialOnlyState(raw);
  }
  if(raw.schema_version!=="1.0"||raw.campaign!=="UVG + WWN")throw Error("Unsupported transcription seed");
  const state=newState();
  state.characters=raw.characters.map(c=>{
    const x=adapt(c,CHARACTER_SCHEMA);
    x.identity.player=playerInitial(x.identity.player);
    const src=c.source||{};
    x.source=adapt({file:src.file,pdf_page:src.pdf_page,source_sha256:src.source_sha256},SOURCE_SCHEMA);
    x.notes=(c.marginal_notes||[]).filter(n=>!/signature|faint|unreadable|erased/i.test(n.text||"")&&!(c.unassigned_items?.length&&/^(left|bottom) margin$/i.test(n.location||""))).map(n=>n.text).join("\n")||null;
    x.gm_notes=(c.marginal_notes||[]).map(n=>n.location+": "+n.text).join("\n")||null;
    x.unassigned_items=(c.unassigned_items||[]).map(n=>adapt({...n,note_written:[n.note_written,n.source_location,n.quantity_uncertain?"Quantity uncertain; see source review.":null].filter(Boolean).join("; ")},ROW_SCHEMAS.unassigned_items));
    x.wealth.other=(c.wealth_written||[]).map(w=>w.note_written).filter(Boolean).join("\n")||null;
    x.review=[
      ...(c.uncertainties||[]).map((r,i)=>({...empty(reviewRow),id:"uncertainty-"+(i+1),kind:"uncertainty",field:r.field,location:r.location,reading:r.reading,reason:r.reason,confidence:r.confidence,resolved:false})),
      ...(c.rules_review||[]).map((r,i)=>({...empty(reviewRow),id:"rules-"+(i+1),kind:"rules",field:r.field,reason:[r.issue,r.suggested].filter(Boolean).join(" "),reference:r.reference,resolved:false}))
    ].map(r=>adapt(r,reviewRow));
    return x;
  });
  const errors=validateState(state);if(errors.length)throw Error(errors.slice(0,8).join("; "));
  return state;
}
export function viewerState(state){
  const result=initialOnlyState(state);
  for(const c of result.characters){
    // Do not expose scan provenance, GM-only notes or the detailed intake/reconciliation record.
    c.source=empty(SOURCE_SCHEMA);c.review=[];c.gm_notes=null;c.override_notes=null;
  }
  result.caravan.gm_notes=null;
  return result;
}
export function attributeModifier(score){
  if(!Number.isInteger(score)||score<3||score>18)return null;
  return score===3?-2:score<8?-1:score<14?0:score<18?1:2;
}
function standardBAB(className,level){
  if(!level||!className)return null;
  const name=className.toLowerCase();
  if(name.includes("adventurer")||name.includes("/")){
    if(name.includes("warrior"))return PARTIAL_WARRIOR_BAB[level];
    if(name.includes("expert")&&(name.includes("mage")||name.includes("psychic")))return Math.floor(level/2);
    return null;
  }
  if(name==="warrior")return level;
  if(name.includes("expert")||name.includes("psychic"))return Math.floor(level/2);
  if(name.includes("mage"))return Math.floor(level/5);
  return null;
}
const PARTIAL_WARRIOR_BAB=[null,1,2,2,3,4,5,5,6,6,7];
const asNumber=v=>v===null||v===undefined||v===""?null:Number(v);
function sumKnown(rows,key){
  let known=0, unknown=0;
  for(const row of rows){const v=row[key];if(typeof v==="number"&&Number.isFinite(v))known+=v;else unknown++;}
  return {known,unknown,count:rows.length};
}
function calcArmor(c,dex,level){
  if(dex===null)return null;
  let ac=10,shield=false,uncertain=false;
  for(const a of c.armor){
    if(a.worn_box_checked===null){uncertain=true;continue;}
    if(!a.worn_box_checked)continue;
    if(/shield/i.test(a.name||"")){shield=true;continue;}
    const value=asNumber(a.ac_written);if(value===null||!Number.isFinite(value)){uncertain=true;continue;}ac=Math.max(ac,value);
  }
  const defense=c.foci.find(f=>/impervious defense/i.test(f.name||"")&&f.level_written>=1);
  if(defense&&!level)return null;
  if(defense)ac=Math.max(ac,15+Math.ceil(level/2));
  if(uncertain)return null;
  if(shield)ac=ac===10?14:ac+1;
  return ac+dex;
}
export function deriveCharacter(c){
  const calculated={},effective={},written={},warnings=[];
  function add(key,expected,original){
    calculated[key]=expected;written[key]=original??null;
    effective[key]=c.overrides[key]??expected??original??null;
    if(original!==null&&original!==undefined&&expected!==null&&expected!==undefined&&original!==expected&&c.overrides[key]===null)warnings.push(key+" : recorded "+original+", calculated "+expected);
  }
  ATTRIBUTES.forEach(k=>add("modifiers."+k,attributeModifier(c.attributes[k].score),c.attributes[k].modifier_written));
  const mod=k=>effective["modifiers."+k];
  const level=c.identity.level;
  const pair=(a,b)=>level!==null&&mod(a)!==null&&mod(b)!==null?16-level-Math.max(mod(a),mod(b)):null;
  add("saves.physical",pair("str","con"),c.saves.physical);
  add("saves.evasion",pair("int","dex"),c.saves.evasion);
  add("saves.mental",pair("wis","cha"),c.saves.mental);
  add("saves.luck",level!==null?16-level:null,c.saves.luck);
  const cn=c.class_record.name||"", lower=cn.toLowerCase();
  const partialWarrior=lower.includes("warrior")&&(lower.includes("adventurer")||lower.includes("/"));
  add("combat.base_attack",partialWarrior&&level!==null?PARTIAL_WARRIOR_BAB[level]:standardBAB(cn,level),c.combat.base_attack);
  add("combat.armor_class",calcArmor(c,mod("dex"),level),c.combat.armor_class);
  const strength=c.attributes.str.score;
  add("max_readied",strength===null?null:Math.floor(strength/2),c.max_readied_written);
  add("max_stowed",strength,null);
  const ready=sumKnown(c.readied_items,"encumbrance_written"),stowed=sumKnown(c.stowed_items,"encumbrance_written");
  if(effective.max_readied!==null&&ready.known>effective.max_readied)warnings.push("Readied list exceeds capacity (known "+ready.known+" / "+effective.max_readied+" Enc). Review actual placement.");
  if(effective.max_stowed!==null&&stowed.known>effective.max_stowed)warnings.push("Stowed list exceeds capacity.");
  if(c.combat.current_hp!==null&&c.combat.max_hp!==null&&c.combat.current_hp>c.combat.max_hp)warnings.push("Current HP exceeds max HP.");
  if(c.combat.system_strain!==null&&c.attributes.con.score!==null&&c.combat.system_strain>c.attributes.con.score)warnings.push("System Strain exceeds Constitution.");
  if(level===1&&SKILLS.some(k=>c.skills[k]>1))warnings.push("A first-level character normally cannot have skills above rank 1.");
  const hasFocus=pattern=>c.foci.some(f=>pattern.test(f.name||"")&&f.level_written>=1);
  if(hasFocus(/^rider$/i)&&(c.skills.Ride===null||c.skills.Ride<0))warnings.push("Rider grants Ride; confirm the trained rank.");
  if(hasFocus(/^deal\s*maker$/i)&&((c.skills.Trade===null||c.skills.Trade<0)||(/^merchant$/i.test(c.background.name||"")&&c.skills.Trade===0)))warnings.push("Dealmaker grants Trade; check the recorded rank against background training.");
  if(hasFocus(/^(healer|gifted chirurgeon)$/i)&&(c.skills.Heal===null||c.skills.Heal<0))warnings.push("Healer/Gifted Chirurgeon grants Heal; confirm the trained rank.");
  if(level===1&&hasFocus(/^die hard$/i)&&c.combat.max_hp!==null&&mod("con")!==null){
    const warrior=lower.includes("warrior"),fullMage=lower.includes("mage")&&!lower.includes("/")&&!lower.includes("adventurer");
    const min=Math.max(1,1+(warrior?2:fullMage?-1:0)+mod("con"))+2;
    if(c.combat.max_hp<min)warnings.push("Recorded max HP is below the level-one minimum with Die Hard (minimum "+min+").");
  }
  if(!level)warnings.push("Level is not recorded; level-dependent calculations are provisional.");
  const poly=c.foci.find(f=>/^polymath$/i.test(f.name||"")&&f.level_written>=1);
  const effectiveSkills=Object.fromEntries(SKILLS.map(k=>[k,poly&&!["Punch","Shoot","Stab"].includes(k)?Math.max(c.skills[k]??-1,poly.level_written-1):c.skills[k]]));
  return {calculated,effective,written,warnings,ready,stowed,effectiveSkills,polymath:poly?.level_written??null};
}
export function deriveCaravan(c){
  const cap=sumKnown(c.transport,"capacity_sacks"),sup=sumKnown(c.supplies,"sacks"),cargo=sumKnown(c.cargo,"sacks");
  const supply=c.supplies.filter(x=>x.kind==="Supplies"),fuel=c.supplies.filter(x=>x.kind==="Fuel");
  const food=sumKnown(supply,"sacks"),fuelSacks=sumKnown(fuel,"sacks");
  const remaining= c.transport.length&&cap.unknown===0&&sup.unknown===0&&cargo.unknown===0&&(c.supplies.length||c.cargo.length)?cap.known-sup.known-cargo.known:null;
  const coverage=(stock,rows,use)=>rows.length&&stock.unknown===0&&typeof use==="number"&&use>0?stock.known/use:null;
  return {cap,sup,cargo,remaining,supplyWeeks:coverage(food,supply,c.weeklySupplyUse),fuelWeeks:coverage(fuelSacks,fuel,c.weeklyFuelUse)};
}
const DANGEROUS=new Set(["__proto__","prototype","constructor"]);
function pathParts(path){
  if(typeof path!=="string"||!path.length||path.length>200)throw Error("Invalid field path.");
  const parts=path.split(".");
  if(parts.some(p=>!p||DANGEROUS.has(p)))throw Error("Invalid field path.");
  return parts;
}
// The scan proposal allows scalar fields and whole lists, not arbitrary paths,
// IDs, private source, review status, or overrides. Explicit before value is required.
function patchSchema(target,parts){
  const root=target==="caravan"?CARAVAN_SCHEMA:CHARACTER_SCHEMA;
  if(["id","source","review","overrides","override_notes","gm_notes"].includes(parts[0]))throw Error("This field cannot be changed by a scan proposal.");
  let s=root;
  for(const key of parts){
    if(s.type!=="object"||!own(s.fields,key))throw Error("Unknown or non-editable field: "+parts.join("."));
    s=s.fields[key];
  }
  if(s.type==="object")throw Error("Choose a scalar field or a complete list.");
  return s;
}
function getAt(object,parts){return parts.reduce((v,k)=>v?.[k],object);}
function setAt(object,parts,value){const parent=parts.slice(0,-1).reduce((v,k)=>v[k],object);parent[parts.at(-1)]=clone(value);}
function canonical(value){if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";if(isObject(value))return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",")+"}";return JSON.stringify(value);}
export function reviewPatch(state,patch){
  if(!isObject(patch)||patch.schemaVersion!==1||!Array.isArray(patch.changes)||!patch.changes.length||patch.changes.length>100)throw Error("Expected a scan patch with schemaVersion: 1 and 1–100 changes.");
  const seen=new Set();
  return patch.changes.map((change,i)=>{
    if(!isObject(change)||!own(change,"before")||!own(change,"after"))throw Error("Change "+(i+1)+" requires before and after.");
    const target=change.characterId||change.target;
    const record=target==="caravan"?state.caravan:state.characters.find(c=>c.id===target);
    if(!record)throw Error("Unknown target in change "+(i+1));
    const parts=pathParts(change.path);
    const schema=patchSchema(target,parts);
    const errors=schemaErrors(change.after,schema,change.path);
    if(errors.length)throw Error(errors.join("; "));
    const key=target+":"+change.path;
    if(seen.has(key))throw Error("Duplicate change for "+key);seen.add(key);
    const current=getAt(record,parts);
    return {index:i,target,path:change.path,current:clone(current),before:clone(change.before),after:change.path==="identity.player"&&target!=="caravan"?playerInitial(change.after):clone(change.after),
      source:typeof change.source==="string"?change.source.slice(0,500):null,
      confidence:typeof change.confidence==="string"?change.confidence.slice(0,100):null,
      matches:canonical(current)===canonical(change.before)};
  });
}
export function applyReviewedPatch(state,patch,accepted){
  const entries=reviewPatch(state,patch),next=clone(state);
  const indices=new Set(accepted);
  if([...indices].some(i=>!Number.isInteger(i)||i<0||i>=entries.length))throw Error("Invalid selection.");
  for(const entry of entries){
    if(!indices.has(entry.index))continue;
    if(!entry.matches)throw Error("Resolve stale proposal before applying "+entry.path);
    const record=entry.target==="caravan"?next.caravan:next.characters.find(c=>c.id===entry.target);
    setAt(record,pathParts(entry.path),entry.path==="identity.player"&&entry.target!=="caravan"?playerInitial(entry.after):entry.after);
  }
  const errors=validateState(next);if(errors.length)throw Error(errors.slice(0,8).join("; "));
  return next;
}
const personalLists=["readied_items","stowed_items","stored_items","unassigned_items"];
export function movePersonalToCaravan(state,id,listKey,index){
  if(!personalLists.includes(listKey)||!Number.isInteger(index))throw Error("Invalid personal item.");
  const next=clone(state),c=next.characters.find(x=>x.id===id);
  const row=c?.[listKey]?.[index];
  if(!row||!row.name?.trim())throw Error("Name the item before moving it.");
  next.caravan.cargo.push({...emptyRow("cargo"),name:row.name,quantity:row.quantity_written,unit:"item",
    notes:[row.note_written,"Transferred from "+c.identity.name+(row.encumbrance_written!==null&&row.encumbrance_written!==undefined?" (previously "+row.encumbrance_written+" personal Enc)":"")].filter(Boolean).join("; ")});
  c[listKey].splice(index,1);
  const errors=validateState(next);if(errors.length)throw Error(errors.slice(0,5).join("; "));
  return next;
}
export function moveCaravanToPersonal(state,index,id,listKey="stowed_items"){
  if(!personalLists.includes(listKey)||!Number.isInteger(index))throw Error("Invalid item destination.");
  const next=clone(state),c=next.characters.find(x=>x.id===id),row=next.caravan.cargo[index];
  if(!c||!row||!row.name?.trim())throw Error("Choose a character and a named cargo item.");
  const q=row.quantity,quantity=Number.isInteger(q)&&(!row.unit||/^(item|items|count)$/i.test(row.unit))?q:null;
  const item={...emptyRow(listKey),name:row.name,quantity_written:quantity,
    note_written:[row.notes,"Transferred from caravan"+(q!==null?" ("+q+" "+(row.unit||"units")+")":""),row.sacks!==null?"previously "+row.sacks+" sacks":null].filter(Boolean).join("; ")};
  c[listKey].push(item);next.caravan.cargo.splice(index,1);
  const errors=validateState(next);if(errors.length)throw Error(errors.slice(0,5).join("; "));
  return next;
}
