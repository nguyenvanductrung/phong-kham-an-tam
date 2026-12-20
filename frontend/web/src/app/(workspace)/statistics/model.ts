export const day = 86400000;
export const MAX_REPORT_DAYS = 366;
const MAX_VISIT_REQUESTS = 96;
export const localDay = (t: number) => new Date(t + 7 * 3600000).toISOString().slice(0,10);
export const midnight = (s:string) => Date.parse(s+"T00:00:00+07:00");
export type Visit = {id:string; patientId:string; doctorId:string; scheduledAt:string; status:string; serviceName?:string};
export type Doctor = {id:string;name:string};
export type Query = { period?:string; from?:string; to?:string; doctor?:string };
export const shortcuts = [
  ["1","Hôm nay"],["yesterday","Hôm qua"],["7","7 ngày qua"],["30","30 ngày qua"],
  ["week","Tuần này"],["last-week","Tuần trước"],
  ["month","Tháng này"],["last-month","Tháng trước"],["quarter","Quý này"],["year","Năm nay"],
  ["custom","Tùy chỉnh khoảng thời gian"]
] as const;

export function range(q:Query,today:string) {
  const period=q.period || "7";
  const [year,month]=today.split("-").map(Number);
  const date=midnight(today);
  const monday=date-((new Date(today).getUTCDay()+6)%7)*day;
  const first=(m:number)=>localDay(Date.UTC(year,m,1));
  let from=today,to=today;
  switch(period){
    case "1":break;
    case "7":case "30":from=localDay(date-(Number(period)-1)*day);break;
    case "yesterday":from=to=localDay(date-day);break;
    case "week":from=localDay(monday);break;
    case "last-week":from=localDay(monday-7*day);to=localDay(monday-day);break;
    case "month":from=first(month-1);break;
    case "last-month":from=first(month-2);to=localDay(midnight(first(month-1))-day);break;
    case "quarter":from=first(Math.floor((month-1)/3)*3);break;
    case "year":from=first(0);break;
    case "custom":from=q.from||"";to=q.to||"";break;
    default:return null;
  }
  const start=midnight(from),end=midnight(to)+day;
  if (![from,to].every(s=>/^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(midnight(s)) && localDay(midnight(s))===s)
    || to>today || end<=start || end-start>MAX_REPORT_DAYS*day) return null;
  return {start,end,from,to,period,count:(end-start)/day};
}
export type Period = NonNullable<ReturnType<typeof range>>;
export async function loadVisits(start:number,end:number,fetchPage:(a:number,b:number)=>Promise<Visit[]>):Promise<Visit[]> {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end<=start || end-start>MAX_REPORT_DAYS*day) {
    throw Error("Invalid report range");
  }
  const rows:Visit[]=[];
  let requests=0;
  async function read(a:number,b:number):Promise<void>{
    if(++requests>MAX_VISIT_REQUESTS) throw Error("Too many results");
    const page=await fetchPage(a,b);
    if(!Array.isArray(page)) throw Error("Invalid data");
    if(page.length<500){rows.push(...page);return}
    if(b-a<=60000)throw Error("Incomplete results");
    const middle=a+Math.floor((b-a)/2);
    await read(a,middle);
    await read(middle,b);
  }
  // The scheduling API uses half-open intervals, capped at 31 days and 500 rows.
  for(let cursor=start;cursor<end;cursor+=31*day){
    await read(cursor,Math.min(end,cursor+31*day));
  }
  return [...new Map(rows.map(r=>[r.id,r])).values()];
}
export function summarize(rows:Visit[],p:Period,doctors:Doctor[],doctor:string){
  const selected=rows.filter(r=>!doctor||r.doctorId===doctor);
  const daily=Array.from({length:p.count},(_,i)=>({date:localDay(p.start+i*day),patients:new Set<string>(),visits:0,scheduled:0,cancelled:0,absent:0}));
  const buckets=[0,0,0,0,0],patients=new Set<string>(),services=new Map<string,number>(),staff=new Map<string,number>();
  const heat=Array.from({length:7},()=>Array<number>(7).fill(0));
  for(const r of selected){
    const t=Date.parse(r.scheduledAt),d=daily[Math.floor((t-p.start)/day)];
    if(!d || !r.patientId || !r.doctorId) throw Error("Invalid appointment");
    d.scheduled++;
    const category = r.status==="COMPLETED"?0:r.status==="CANCELLED"?1:r.status==="NO_SHOW"?2:
      ["BOOKED","CONFIRMED","ARRIVED","IN_PROGRESS"].includes(r.status)?3:4;
    buckets[category]++;
    if(category===1)d.cancelled++;
    if(category===2)d.absent++;
    if(category!==0)continue;
    d.visits++;d.patients.add(r.patientId);patients.add(r.patientId);
    const name=r.serviceName?.trim()||"Chưa phân loại";
    services.set(name,(services.get(name)||0)+1);
    staff.set(r.doctorId,(staff.get(r.doctorId)||0)+1);
    const local=new Date(t+7*3600000),hour=local.getUTCHours();
    const slot=hour<7||hour>=19?6:Math.floor((hour-7)/2);
    heat[slot][(local.getUTCDay()+6)%7]++;
  }
  // Group long charts without adding daily unique-patient counts together.
  const trend: {date:string;until:string;scheduled:number;visits:number;patients:number}[]=[];
  let key="",unique=new Set<string>();
  for(const [i,d] of daily.entries()){
    const group=p.count<=31?d.date:p.count<=100?String(Math.floor(i/7)):d.date.slice(0,7);
    if(group!==key){
      key=group;
      unique=new Set<string>();
      trend.push({date:d.date,until:d.date,scheduled:0,visits:0,patients:0});
    }
    const point=trend[trend.length-1];
    point.until=d.date;
    point.scheduled+=d.scheduled;
    point.visits+=d.visits;
    for(const id of d.patients)unique.add(id);
    point.patients=unique.size;
  }
  const rank=(m:Map<string,number>)=>[...m].sort((a,b)=>b[1]-a[1]);
  return {trend,total:selected.length,people:patients.size,buckets,heat,
    daily:daily.map(d=>({...d,patients:d.patients.size})),
    services:rank(services),staff:rank(staff).map(([id,n])=>[doctors.find(d=>d.id===id)?.name||"Ngoài danh mục",n] as [string,number])};
}
