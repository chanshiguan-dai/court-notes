import type { Entry } from "./model";
const STORAGE_KEY="court-notes:v1:entries";
export function readEntries():Entry[]{
 const raw=localStorage.getItem(STORAGE_KEY);
 if(!raw)return [];
 const parsed=JSON.parse(raw);
 if(!Array.isArray(parsed))throw new Error("记录格式错误，请先备份");
 return parsed;
}
export function writeEntries(entries:Entry[]){
 localStorage.setItem(STORAGE_KEY,JSON.stringify(entries));
}
export function saveEntry(entry:Entry):Entry[]{
 const next=[...readEntries().filter(e=>e.id!==entry.id),entry];writeEntries(next);return next;
}
export function removeEntry(id:string):Entry[]{
 const next=readEntries().filter(e=>e.id!==id);writeEntries(next);return next;
}
