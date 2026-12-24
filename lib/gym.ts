export type Member = {id:string; name:string; email:string; phone:string; plan:string; fee:number; due:number; expiry:string; joined:string; status:"active"|"frozen"; share:boolean; goal:string; split:string; logs:Log[]; body:BodyLog[]; nutrition:Nutrition[]; consentBuddy:boolean};
export type Log = {id:string; date:string; exercise:string; sets:number; reps:number; weight:number};
export type BodyLog = {id:string; date:string; weight:number; waist:number};
export type Nutrition = {id:string; date:string; meal:string; calories:number; protein:number};
export type Visit = {id:string; memberId:string; in:string; out:string|null};
export type Payment = {id:string; memberId:string; amount:number; date:string; method:string};
export type Equipment = {id:string; name:string; muscle:string; instructions:string; status:"Available"|"Maintenance"; location:string};
export type Ticket = {id:string; equipmentId:string; memberId:string; detail:string; date:string; done:boolean};
export type State = {gym:string; capacity:number; members:Member[]; visits:Visit[]; payments:Payment[]; equipment:Equipment[]; tickets:Ticket[]; notes:Record<string,string>;};
export type Workspace = {live:State};
export const uid=()=>crypto.randomUUID();
export const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
export const day=(offset=0)=>{const d=new Date(today()+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)};
export const indianDay=(value:string)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(value));
export const money=(x:number)=>"₹"+x.toLocaleString("en-IN",{maximumFractionDigits:0});
export const dateLabel=(d:string)=>new Date(d.length===10?d+"T12:00:00Z":d).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Kolkata"});
export const daysBetween=(a:string,b:string)=>Math.round((Date.parse(b+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/86400000);
export function blankMember(name:string,email:string,phone:string,plan:string,fee:number,expiry:string):Member {
 return {id:uid(),name,email,phone,plan,fee,due:fee,expiry,joined:today(),status:"active",share:false,goal:"Build strength",split:"Push / Pull / Legs",logs:[],body:[],nutrition:[],consentBuddy:false};
}
export function emptyState():State{return {gym:"My Gym",capacity:40,members:[],visits:[],payments:[],equipment:[],tickets:[],notes:{}}}
export function parseWorkspace(raw:string):Workspace{
 try{
  const parsed=JSON.parse(raw) as Partial<Workspace> & Partial<State>;
  if(parsed&&parsed.live&&Array.isArray(parsed.live.members)){return {live:parsed.live};}
  if(parsed&&Array.isArray(parsed.members)){return {live:parsed as State};}
 }catch{}
 return {live:emptyState()};
}
export function risk(s:State,m:Member){
 const last=s.visits.filter(v=>v.memberId===m.id).map(v=>indianDay(v.in)).sort().at(-1)||m.joined;
 const absent=Math.max(0,daysBetween(last,today())),remain=daysBetween(today(),m.expiry);
 const score=Math.min(100,(absent>=10?65:absent>=5?35:0)+(remain<0?30:remain<=7?20:0)+(m.due>0?15:0));
 return {score,absent,remain,reason:[absent>=5?"Absent "+absent+" days":"",remain<0?"Expired":remain<=7?"Renewal approaching":"",m.due>0?"Fees due":""].filter(Boolean).join(" · ")||"Consistent activity"};
}
export function memberStatus(m:Member){return m.status==="frozen"?"Frozen":m.expiry<today()?"Expired":daysBetween(today(),m.expiry)<=7?"Expiring":"Active"}
