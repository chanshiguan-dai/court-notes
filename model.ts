export type Kind = "game" | "training" | "plan";
export type Drill = { id:string; name:string; target:string; done:boolean };
export type Entry = {
 id:string; kind:Kind; date:string; title:string; body?:string; location:string; minutes:number; opponent:string; score:string; result:string; rating:number;
 tags:string[]; good:string; improve:string; next:string; notes:string; drills:Drill[]; completed:boolean
};
export const categories = ["投篮","运球","终结","传球","防守","体能","战术","心态","篮板","脚步"];
export const labels:Record<Kind,string> = {game:"比赛复盘",training:"训练复盘",plan:"训练计划"};
