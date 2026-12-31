"use client";
import { useEffect, useRef, useState } from "react";
import { Plus, X, RefreshCw, Pencil, Trash2, Check, Download, Upload } from "lucide-react";
import type { Entry } from "./model";
import { readEntries, saveEntry, removeEntry, writeEntries } from "./storage";
import { markPending, pendingChanges, syncEntries, verifyRepo } from "./sync";

type Mode = "plan" | "review";
const localDate=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const dateLabel=(s:string)=>s.replaceAll("-",".");
const defaultTitle=(mode:Mode)=>mode==="plan"?"训练计划":"复盘记录";
function textOf(e:Entry):string {
 if(typeof e.body==="string")return e.body;
 // Old entries keep all their original data; their written content is presented as a single note.
 const sections:string[]=[];
 if(e.drills?.length)sections.push(e.drills.map(d=>`${d.done?"✓ ":""}${d.name}${d.target?" · "+d.target:""}`).join("\n"));
 if(e.good)sections.push("做得好的地方\n"+e.good);
 if(e.improve)sections.push("发现的问题\n"+e.improve);
 if(e.next)sections.push("下次改进\n"+e.next);
 if(e.notes)sections.push(e.notes);
 return sections.join("\n\n");
}
function blank(mode:Mode):Entry{return {id:crypto.randomUUID(),kind:mode==="plan"?"plan":"training",date:localDate(),title:"",body:"",location:"",minutes:0,opponent:"",score:"",result:"",rating:0,tags:[],good:"",improve:"",next:"",notes:"",drills:[],completed:false}}
function modeOf(e:Entry):Mode{return e.kind==="plan"?"plan":"review"}
export default function Journal(){
 const [mode,setMode]=useState<Mode>("plan"),[entries,setEntries]=useState<Entry[]>([]),[draft,setDraft]=useState<Entry|null>(null);
 const [err,setErr]=useState(""),[notice,setNotice]=useState(""),[syncOpen,setSyncOpen]=useState(false),[tokenText,setTokenText]=useState(""),[connected,setConnected]=useState(false),[syncBusy,setSyncBusy]=useState(false),[syncError,setSyncError]=useState(""),[syncLast,setSyncLast]=useState("");
 const auth=useRef<{token:string;branch:string}|null>(null);
 const busy=useRef(false);
 useEffect(()=>{try{setEntries(readEntries())}catch{setErr("本机记录读取失败，请勿清除浏览器数据。")}},[]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(""),3000);return()=>clearTimeout(t)},[notice]);
 useEffect(()=>{const listener=(e:KeyboardEvent)=>{if(e.key==="Escape"){setDraft(null);if(!busy.current)setSyncOpen(false)}};window.addEventListener("keydown",listener);return()=>window.removeEventListener("keydown",listener)},[]);
 async function syncNow(quiet=false){
  const session=auth.current;if(!session||busy.current)return;
  busy.current=true;setSyncBusy(true);setSyncError("");
  try {
   let merged=await syncEntries(session.token,session.branch);
   // If another note was edited while the first request was in flight, send that new change too.
   for(let i=0;i<2&&Object.keys(pendingChanges()).length;i++)merged=await syncEntries(session.token,session.branch);
   setEntries(merged);setSyncLast(new Date().toLocaleString("zh-CN",{hour:"2-digit",minute:"2-digit",month:"numeric",day:"numeric"}));
   if(!quiet)setNotice("已同步到 GitHub");
  } catch(e){setSyncError((e as Error).message);setNotice("本机已保存，GitHub 同步未完成")}
  finally{busy.current=false;setSyncBusy(false)}
 }
 async function connect(){
  if(busy.current||!tokenText.trim())return;busy.current=true;setSyncBusy(true);setSyncError("");
  try{const token=tokenText.trim();const branch=await verifyRepo(token);const merged=await syncEntries(token,branch);auth.current={token,branch};setTokenText("");setConnected(true);setEntries(merged);setSyncLast(new Date().toLocaleString("zh-CN",{hour:"2-digit",minute:"2-digit",month:"numeric",day:"numeric"}));setNotice("已连接并同步")}
  catch(e){auth.current=null;setConnected(false);setSyncError((e as Error).message)}
  finally{busy.current=false;setSyncBusy(false)}
 }
 function disconnect(){auth.current=null;setConnected(false);setTokenText("");setSyncLast("");setSyncError("");setNotice("已断开同步，本机记录保留")}
 function open(e:Entry){setErr("");setDraft({...e,body:textOf(e)})}
 function add(){setErr("");setDraft(blank(mode))}
 function patch(p:Partial<Entry>){setDraft(e=>e?{...e,...p}:null)}
 function save(){
  if(!draft)return;
  const body=draft.body?.trim()||"";
  if(!body&&!draft.title.trim()){setErr("请写下标题或内容。");return}
  const entry={...draft,body,title:draft.title.trim()||defaultTitle(modeOf(draft))};
  try{const items=saveEntry(entry);markPending(entry.id,entry);setEntries(items);setDraft(null);setErr("");setNotice("已保存");void syncNow(true)}catch(e){setErr("保存失败，请检查浏览器存储空间。")}
 }
 function remove(e:Entry){
  if(!window.confirm("确定删除这条记录？"))return;
  try{setEntries(removeEntry(e.id));markPending(e.id,null);setDraft(null);setNotice("已删除");void syncNow(true)}catch{setErr("删除失败，请重试。")}
 }
 function exportData(){
  const a=document.createElement("a");const url=URL.createObjectURL(new Blob([JSON.stringify(readEntries(),null,2)],{type:"application/json"}));a.href=url;a.download="篮球手记-"+localDate()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 async function importData(f:File){
  try{const data=JSON.parse(await f.text());if(!Array.isArray(data)||!data.every(e=>e&&typeof e.id==="string"&&typeof e.title==="string"&&typeof e.date==="string"&&["plan","game","training"].includes(e.kind)))throw Error("请选择场上手记导出的 JSON 文件");
   const m=new Map(readEntries().map(e=>[e.id,e]));for(const e of data as Entry[]){m.set(e.id,e);markPending(e.id,e)}const items=[...m.values()];writeEntries(items);setEntries(items);setNotice("已导入记录");void syncNow(true)
  }catch(e){setSyncError((e as Error).message)}
 }
 const shown=entries.filter(e=>modeOf(e)===mode).sort((a,b)=>b.date.localeCompare(a.date));
 const isExisting=!!draft&&entries.some(e=>e.id===draft.id);
 return <main className="shell">
  <header className="header"><div className="brand"><span className="ball" aria-hidden="true"><i/><b/></span><h1>场上手记</h1></div><button type="button" className="sync-link" onClick={()=>setSyncOpen(true)} aria-label={connected?"GitHub 已连接":"GitHub 同步"}><RefreshCw size={17}/><span>{syncBusy?"同步中…":connected?"已连接":"同步"}</span></button></header>
  <nav className="tabs" aria-label="模块"><button className={mode==="plan"?"active":""} aria-current={mode==="plan"?"page":undefined} onClick={()=>{setMode("plan");setErr("")}}>训练计划</button><button className={mode==="review"?"active":""} aria-current={mode==="review"?"page":undefined} onClick={()=>{setMode("review");setErr("")}}>复盘记录</button></nav>
  <section className="workspace">
    <div className="section-head"><h2>{mode==="plan"?"训练计划":"复盘记录"}</h2><button className="primary" onClick={add}><Plus size={20}/>{mode==="plan"?"新建计划":"写复盘"}</button></div>
    {err&&!draft&&<p className="error">{err}</p>}
    {shown.length>0?<div className="entries">{shown.map(e=><button key={e.id} className="entry" onClick={()=>open(e)}><div className="entry-head"><h3>{e.title||defaultTitle(mode)}</h3><time dateTime={e.date}>{dateLabel(e.date)}</time></div><p className="preview">{textOf(e)||"（未填写内容）"}</p><span className="edit-small"><Pencil size={14}/><span>编辑</span></span></button>)}</div>:<div className="empty"><p>{mode==="plan"?"还没有训练计划":"还没有复盘记录"}</p><button className="empty-add" onClick={add}><Plus size={17}/>{mode==="plan"?"写下下一次训练计划":"写下这次打球的心得"}</button></div>}
  </section>
  {draft&&<div className="overlay" onClick={()=>setDraft(null)}><section className="editor" role="dialog" aria-modal="true" aria-label={modeOf(draft)==="plan"?"训练计划":"复盘记录"} onClick={e=>e.stopPropagation()}>
   <div className="dialog-head"><h2>{isExisting?"编辑":"新建"}{defaultTitle(modeOf(draft))}</h2><button className="icon-button" aria-label="关闭" onClick={()=>setDraft(null)}><X size={22}/></button></div>
   <form onSubmit={e=>{e.preventDefault();save()}}><div className="editor-body">
    <label className="date-field"><span>日期</span><input type="date" value={draft.date} required onChange={e=>patch({date:e.target.value})}/></label>
    <input className="title-input" aria-label="标题" value={draft.title} maxLength={200} onChange={e=>patch({title:e.target.value})} placeholder={modeOf(draft)==="plan"?"训练计划标题（可选）":"复盘标题（可选）"}/>
    <label className="body-field"><span>{modeOf(draft)==="plan"?"训练内容":"记录与反思"}</span><textarea aria-label={modeOf(draft)==="plan"?"训练内容":"记录与反思"} value={draft.body||""} onChange={e=>patch({body:e.target.value})} placeholder={modeOf(draft)==="plan"?"写下准备练什么、怎么练……":"写下比赛或训练中想到的任何内容……"}/></label>
    {err&&<p className="error">{err}</p>}
   </div><div className="editor-foot">{isExisting?<button type="button" className="delete" onClick={()=>remove(draft)}><Trash2 size={17}/>删除</button>:<span/>}<div className="editor-actions"><button type="button" className="secondary" onClick={()=>setDraft(null)}>取消</button><button type="submit" className="primary"><Check size={18}/>保存</button></div></div></form>
  </section></div>}
  {syncOpen&&<div className="overlay" onClick={()=>!syncBusy&&setSyncOpen(false)}><section className="sync-dialog editor" role="dialog" aria-modal="true" aria-label="GitHub 同步" onClick={e=>e.stopPropagation()}>
   <div className="dialog-head"><h2>GitHub 同步</h2><button className="icon-button" aria-label="关闭" disabled={syncBusy} onClick={()=>setSyncOpen(false)}><X size={22}/></button></div>
   <div className="editor-body"><p>{connected?"已连接你的私有日志仓库。":"未连接时，记录保存在当前浏览器中。连接后可同步到你的 GitHub 私有仓库。"}</p>
    {connected?<><p className="muted">上次同步：{syncLast||"尚未同步"}</p><button className="primary wide" disabled={syncBusy} onClick={()=>syncNow()}><RefreshCw size={17}/>{syncBusy?"同步中…":"立即同步"}</button><button className="secondary wide" disabled={syncBusy} onClick={disconnect}>断开连接</button></>:<><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">创建 GitHub 令牌</a><p className="muted">仅授权 court-notes-data 私有仓库，Contents 设为 Read and write。令牌不会被保存，关闭页面后需重新连接。</p><input aria-label="访问令牌" type="password" autoComplete="off" placeholder="访问令牌" value={tokenText} onChange={e=>setTokenText(e.target.value)}/><button className="primary wide" disabled={syncBusy||!tokenText.trim()} onClick={connect}>{syncBusy?"连接中…":"连接并同步"}</button></>}
    {syncError&&<p className="error">{syncError}</p>}
    <div className="backup"><button className="secondary" onClick={exportData}><Download size={16}/>导出</button><label className="secondary import"><Upload size={16}/>导入<input type="file" accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];if(f)void importData(f);e.currentTarget.value=""}}/></label></div>
   </div>
  </section></div>}
  {notice&&<div role="status" className="toast">{notice}</div>}
 </main>
}
