import { getStore } from "@netlify/blobs";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { validateState, viewerState } from "../../assets/js/uvg-register-model.js";

const STORE = "uvg-campaign-register";
const KEY = "campaigns/uvg-wwn/state";
const MAX_BODY = 1_000_000;
const PAGE = "/vault/systems/uvg/characters/";
const jwks = new Map();
const json = (data,status=200) => new Response(JSON.stringify(data),{
  status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"private, no-store, max-age=0","x-content-type-options":"nosniff"}
});
export function roleForEmail(email,gmEmails,viewerEmails=""){
  const list=value=>new Set(String(value||"").split(/[;,\s]+/).map(v=>v.trim().toLowerCase()).filter(Boolean));
  const value=String(email||"").trim().toLowerCase();
  if(!value)return null;
  if(list(gmEmails).has(value))return "gm";
  const viewers=list(viewerEmails);
  // If no explicit viewer allowlist is set, the verified Access application's
  // own Allow policy determines which signed-in users may view.
  return viewers.size===0||viewers.has(value)?"viewer":null;
}
async function auth(request){
  const aud=process.env.CLOUDFLARE_ACCESS_UVG_AUD?.trim();
  const gm=process.env.UVG_GM_EMAILS?.trim();
  if(!aud||!gm)return {configurationError:true};
  const token=request.headers.get("cf-access-jwt-assertion");
  if(!token)return {};
  const team=(process.env.CLOUDFLARE_ACCESS_TEAM_DOMAIN||"schwa51.cloudflareaccess.com").trim();
  const issuer=(team.startsWith("https://")?team:"https://"+team).replace(/\/+$/,"");
  try{
    if(!jwks.has(issuer))jwks.set(issuer,createRemoteJWKSet(new URL(issuer+"/cdn-cgi/access/certs")));
    const {payload}=await jwtVerify(token,jwks.get(issuer),{issuer,audience:aud});
    if(typeof payload.email!=="string"||typeof payload.exp!=="number")return {};
    return {role:roleForEmail(payload.email,gm,process.env.UVG_VIEWER_EMAILS)};
  }catch{return {};}
}
async function entry(store){return store.getWithMetadata(KEY,{type:"json",consistency:"strong"});}
function envelope(current,role){
  if(!current)return {role,revision:0,updatedAt:null,state:null};
  const {revision,updatedAt,state}=current.data;
  return {role,revision,updatedAt,state:role==="gm"?state:viewerState(state)};
}
export async function handleUvgRegister(request,role,store){
  if(role!=="gm"&&role!=="viewer")return json({error:"Sign in to view the campaign register."},401);
  if(request.method==="GET")return json(envelope(await entry(store),role));
  if(request.method!=="PUT")return json({error:"Method not allowed."},405);
  if(role!=="gm")return json({error:"Only the GM may save or import campaign data."},403);
  const origin=request.headers.get("origin");
  if(origin&&origin!==new URL(request.url).origin)return json({error:"Cross-origin writes are not permitted."},403);
  if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return json({error:"Expected JSON."},415);
  const declared=Number(request.headers.get("content-length")||0);
  if(declared>MAX_BODY)return json({error:"Campaign data is too large."},413);
  let payload;
  try{
    const body=await request.text();
    if(new TextEncoder().encode(body).byteLength>MAX_BODY)return json({error:"Campaign data is too large."},413);
    payload=JSON.parse(body);
  }catch{return json({error:"Invalid JSON."},400);}
  if(!payload||!Number.isSafeInteger(payload.revision)||payload.revision<0)return json({error:"A current revision is required."},400);
  const errors=validateState(payload.state);
  if(errors.length)return json({error:"Invalid campaign data.",details:errors.slice(0,20)},400);
  const current=await entry(store);
  const rev=current?.data.revision??0;
  if(payload.revision!==rev)return json({error:"The register changed since it was opened. Refresh and review your edits before retrying.",revision:rev},409);
  const next={revision:rev+1,updatedAt:new Date().toISOString(),state:payload.state};
  let result;
  try{result=await store.setJSON(KEY,next,current?{onlyIfMatch:current.etag}:{onlyIfNew:true});}
  catch(error){
    const after=await entry(store);
    if((after?.data.revision??0)!==rev)return json({error:"A newer register already exists. Refresh before retrying.",revision:after?.data.revision??0},409);
    throw error;
  }
  if(!result?.modified)return json({error:"A newer register already exists. Refresh before retrying.",revision:(await entry(store))?.data.revision??0},409);
  return json({role,revision:next.revision,updatedAt:next.updatedAt,state:next.state});
}
export default async function handler(request){
  const {configurationError,role}=await auth(request);
  if(configurationError)return json({error:"UVG register authentication is not configured. Set the UVG Access audience and GM email list."},503);
  if(!role)return json({error:"Sign in to view the campaign register."},401);
  if(request.method==="GET"&&new URL(request.url).searchParams.get("login")==="1")return Response.redirect(new URL(PAGE,request.url),302);
  try{return await handleUvgRegister(request,role,getStore({name:STORE,consistency:"strong"}));}
  catch(error){console.error("UVG register storage unavailable",error?.name);return json({error:"Campaign storage is temporarily unavailable. No changes were confirmed."},503);}
}
export const config={path:["/api/uvg/register"]};
