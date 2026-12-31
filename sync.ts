import type { Entry } from "./model";
import { readEntries, writeEntries } from "./storage";

const API="https://api.github.com/repos/chanshiguan-dai/court-notes-data";
const CHANGES="court-notes:v1:pending";
export type Changes=Record<string,Entry|null>;
export function pendingChanges():Changes {
 try {return JSON.parse(localStorage.getItem(CHANGES)||"{}") as Changes;} catch {return {}}
}
export function markPending(id:string,e:Entry|null){const map=pendingChanges();map[id]=e;localStorage.setItem(CHANGES,JSON.stringify(map));}
const headers=(token:string)=>({Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"});
async function github(token:string,path:string,init?:RequestInit){
 return fetch(API+path,{...init,headers:{...headers(token),...init?.headers}});
}
function encode(str:string){const bytes=new TextEncoder().encode(str);let binary="";for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(binary);}
function decode(str:string){const b=atob(str.replace(/\s/g,""));return new TextDecoder().decode(Uint8Array.from(b,c=>c.charCodeAt(0)));}
export async function verifyRepo(token:string){
 const r=await github(token,"");if(!r.ok)throw new Error(r.status===401?"GitHub 令牌无效或已过期":"无法访问私有日志仓库。请检查令牌的仓库范围及 Contents 权限。");
 const data=await r.json();if(!data.private)throw new Error("出于隐私保护，不能同步到公开仓库");
 return data.default_branch as string;
}
async function getCloud(token:string,branch:string){
 const r=await github(token,"/contents/journal.json?ref="+encodeURIComponent(branch));
 if(r.status===404)return {records:[] as Entry[],sha:null};
 if(!r.ok)throw new Error("GitHub 读取失败（"+r.status+"）");
 const d=await r.json();const records=JSON.parse(decode(d.content));
 if(!Array.isArray(records))throw new Error("云端日志格式不正确，已停止同步以保护原文件");
 return {records:records as Entry[],sha:d.sha as string};
}
let syncing:Promise<Entry[]>|null=null;
export function syncEntries(token:string,branch:string):Promise<Entry[]>{
 if(syncing)return syncing;
 syncing=(async()=>{for(let attempt=0;attempt<2;attempt++){
  const cloud=await getCloud(token,branch), changes=pendingChanges();
  const map=new Map(cloud.records.map(e=>[e.id,e]));
  // First connection carries over existing local-only logs if the cloud is empty.
  if(cloud.sha===null)for(const e of readEntries())map.set(e.id,e);
  for(const [id,e] of Object.entries(changes)){if(e)map.set(id,e);else map.delete(id)}
  const merged=[...map.values()];
  if(cloud.sha!==null&&Object.keys(changes).length===0){writeEntries(merged);return merged}
  const body={message:"Update basketball journal",branch,content:encode(JSON.stringify(merged,null,2)),...(cloud.sha?{sha:cloud.sha}:{})};
  const r=await github(token,"/contents/journal.json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  if(r.status===409||r.status===422){if(attempt===0)continue;}
  if(!r.ok)throw new Error("云端保存失败（"+r.status+"）。本机记录仍然保留。");
  const current=pendingChanges();for(const id of Object.keys(changes)){if(JSON.stringify(current[id])===JSON.stringify(changes[id]))delete current[id]}
  localStorage.setItem(CHANGES,JSON.stringify(current));
  for(const [id,e] of Object.entries(current)){if(e)map.set(id,e);else map.delete(id)}
  const final=[...map.values()];writeEntries(final);return final;
 }throw new Error("云端版本发生变化，请重试。");})().finally(()=>{syncing=null});
 return syncing;
}
