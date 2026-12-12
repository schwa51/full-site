import {ATTRIBUTES,SKILLS,SAVES,COMBAT,deriveCharacter,playerInitial} from "./uvg-register-model.js";
const TEMPLATE="/assets/pdfs/UVG_register_fillable.pdf";
const str=v=>v===null||v===undefined?"":String(v);
const mod=v=>v===null||v===undefined?"":v>0?"+"+v:String(v);
function itemText(row){
  return [row.name,row.quantity_written!==null&&row.quantity_written!==undefined?"x"+row.quantity_written:null,
    row.encumbrance_written!==null&&row.encumbrance_written!==undefined?"("+row.encumbrance_written+" Enc)":null,row.note_written].filter(Boolean).join(" ");
}
function splitLines(text,maxChars=70){
  const lines=[];
  for(const paragraph of String(text||"").split(/\r?\n/)){
    if(!paragraph.trim())continue;
    let line="";
    for(const word of paragraph.split(/\s+/)){
      if(line&&line.length+word.length+1>maxChars){lines.push(line);line="";}
      line+=(line?" ":"")+word;
    }
    if(line)lines.push(line);
  }
  return lines;
}
export async function buildCharacterPdf(templateBytes,character){
  const {PDFDocument,StandardFonts,rgb}=await import("../vendor/pdf-lib.esm.min.js");
  const pdf=await PDFDocument.load(templateBytes);
  const form=pdf.getForm(),font=await pdf.embedFont(StandardFonts.Helvetica);
  const d=deriveCharacter(character),overflow=[];
  function printable(v){
    // Helvetica supports WinAnsi; retain Latin accents, replace only unsupported
    // symbols to avoid making the entire export fail on an exotic glyph.
    return Array.from(str(v)).map(ch=>{if(ch==="\n"||ch==="\r")return ch;try{font.encodeText(ch);return ch;}catch{return "?";}}).join("");
  }
  function put(name,value){
    if(value===null||value===undefined||value==="")return;
    const field=form.getTextField(name);
    const text=printable(value);
    field.setText(text);
    // Retain template-sized type while shrinking only when content needs it.
    // The pypdf-created DA may escape its slash, so normalize it for pdf-lib.
    const da=field.acroField.getDefaultAppearance()||"";
    const original=Number(da.match(/Helv\s+([\d.]+)\s+Tf/)?.[1]||9);
    const rect=field.acroField.getWidgets()[0].getRectangle();
    let size=original;
    if(!field.isMultiline())size=Math.max(5,Math.min(size,(rect.width-3)/Math.max(font.widthOfTextAtSize(text.replace(/[\r\n]/g," "),1),.1)));
    else{
      const lineCount=fs=>text.split(/\n/).reduce((n,p)=>{let lines=1,w=0;for(const word of p.split(/\s+/)){const width=font.widthOfTextAtSize(word+" ",fs);if(w&&w+width>rect.width-3){lines++;w=0;}w+=width;}return n+lines;},0);
      while(size>5&&lineCount(size)*font.heightAtSize(size,{descender:true})>rect.height-2)size-=.4;
      size=Math.max(5,size);
    }
    field.acroField.setDefaultAppearance("/Helv "+size.toFixed(2)+" Tf 0.08 0.13 0.25 rg");
    field.setFontSize(size);
  }
  function check(name,value){if(value===true)form.getCheckBox(name).check();}
  function lines(prefix,text,count,maxChars=70){
    const arr=splitLines(text,maxChars);
    arr.slice(0,count).forEach((v,i)=>put(prefix+"."+(i+1),v));
    if(arr.length>count)overflow.push([prefix,...arr.slice(count)].join("\n"));
  }
  function rowFields(rows,prefix,keys,count){
    rows.slice(0,count).forEach((r,i)=>keys.forEach(k=>put(prefix+"."+(i+1)+"."+k,r[k])));
    rows.slice(count).forEach(r=>overflow.push(prefix+": "+keys.map(k=>str(r[k])).filter(Boolean).join(" | ")));
  }
  for(const k of ["name","level","xp","player","homeland","occupation","species","goal","description"])put("identity."+k,k==="player"?playerInitial(character.identity[k]):character.identity[k]);
  put("background.name",character.background.name);put("background.details",character.background.details);
  put("class.name",character.class_record.name);put("class.benefits",character.class_record.benefits);
  for(const k of ATTRIBUTES){
    put("attributes."+k+".score",character.attributes[k].score);
    put("attributes."+k+".modifier",mod(d.effective["modifiers."+k]));
  }
  for(const k of SAVES)put("saves."+k,d.effective["saves."+k]);
  for(const k of COMBAT)put("combat."+k,k==="base_attack"||k==="armor_class"?d.effective["combat."+k]:character.combat[k]);
  for(const k of SKILLS)put("skills."+k,character.skills[k]);
  put("skill_points",character.skill_points);
  rowFields(character.foci,"foci",["name","benefit_written","level_written"],7);
  rowFields(character.weapons,"weapons",["name","hit_written","damage_written","range_written","special_shock_written"],5);
  rowFields(character.armor,"armor",["name","ac_written","special_written"],4);
  character.armor.slice(0,4).forEach((r,i)=>check("armor."+(i+1)+".worn",r.worn_box_checked));
  character.readied_items.slice(0,10).forEach((r,i)=>{put("readied."+(i+1)+".item",itemText(r));check("readied."+(i+1)+".checked",r.readied_box_checked);});
  character.readied_items.slice(10).forEach(r=>overflow.push("Readied: "+itemText(r)));
  put("max_readied",d.effective.max_readied);
  for(let i=1;i<=Math.min(character.ammunition.marked_shots??0,40);i++)check("ammo."+i,true);
  put("ammo.type_notes",[character.ammunition.type_notes,character.ammunition.quantity!==null?"Qty "+character.ammunition.quantity:null,character.ammunition.marked_shots>40?"Marked "+character.ammunition.marked_shots:null].filter(Boolean).join("; "));
  lines("goals",character.goals,6);
  const noteText=[character.identity.alias?"Alias: "+character.identity.alias:null,character.notes,
    ...character.unassigned_items.map(r=>"Other: "+itemText(r)),
    ...character.spells.filter(r=>r.note_written).map(r=>"Spell note: "+r.name+": "+r.note_written),
    d.warnings.length?"See register for unresolved rules calculations.":null,
    "Derived fields use current calculated values or GM overrides."].filter(Boolean).join("\n");
  lines("notes",noteText,14);
  lines("projects",character.projects,6);
  put("projects.renown",character.renown);
  Object.entries(character.mount).forEach(([k,v])=>put("mount."+k,v));
  Object.entries(character.wealth).forEach(([k,v])=>put("wealth."+k,v));
  put("languages",character.languages);
  character.stowed_items.slice(0,18).forEach((r,i)=>{put("stowed."+(i+1)+".item",[r.name,r.quantity_written!==null?"x"+r.quantity_written:null,r.note_written].filter(Boolean).join(" "));put("stowed."+(i+1)+".weight",r.encumbrance_written);});
  character.stowed_items.slice(18).forEach(r=>overflow.push("Stowed: "+itemText(r)));
  character.stored_items.slice(0,9).forEach((r,i)=>put("stored."+(i+1),itemText(r)));
  character.stored_items.slice(9).forEach(r=>overflow.push("Stored: "+itemText(r)));
  character.magical_arts.slice(0,8).forEach((r,i)=>put("magical_arts."+(i+1),[r.name,r.note_written].filter(Boolean).join(" — ")));
  character.magical_arts.slice(8).forEach(r=>overflow.push("Art: "+[r.name,r.note_written].filter(Boolean).join(" — ")));
  character.spells.slice(0,12).forEach((r,i)=>put("high_magic."+(i+1),[r.name,r.tag_written?"("+r.tag_written+")":null,r.prepared===true?"[prepared]":null].filter(Boolean).join(" ")));
  character.spells.slice(12).forEach(r=>overflow.push("Spell: "+[r.name,r.tag_written,r.note_written].filter(Boolean).join(" — ")));
  put("effort.current",character.effort.current);put("effort.max",character.effort.max);
  rowFields(character.allies_enemies,"allies_enemies",["name","location","status"],8);
  form.updateFieldAppearances(font);
  if(overflow.length){
    let page,y;
    const newPage=()=>{page=pdf.addPage([595.28,841.89]);page.drawText(printable(character.identity.name+" — Additional notes"),{x:36,y:795,size:17,font,color:rgb(.45,.15,.49)});y=765;};
    newPage();
    for(const entry of overflow){
      for(const line of splitLines(printable(entry),94)){
        if(y<44)newPage();
        page.drawText(line,{x:36,y,size:9.5,font,color:rgb(.1,.1,.15),maxWidth:520});y-=14;
      }
      y-=5;
    }
  }
  pdf.setTitle("Hero of the UVG - "+printable(character.identity.name));
  pdf.setSubject("Character register export; current values");
  return pdf.save();
}
export async function downloadCharacterPdf(character){
  const response=await fetch(TEMPLATE,{cache:"force-cache"});
  if(!response.ok)throw Error("The blank character template is unavailable.");
  const bytes=await buildCharacterPdf(await response.arrayBuffer(),character);
  const blob=new Blob([bytes],{type:"application/pdf"});
  const link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download=character.id+".pdf";link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
