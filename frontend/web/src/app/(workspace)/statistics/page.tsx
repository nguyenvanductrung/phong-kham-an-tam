import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { serverApi } from "@/lib/server-api";
import { loadVisits, localDay, MAX_REPORT_DAYS, range, summarize, type Period, type Doctor, type Query, type Visit } from "./model";
import { Report } from "./report";
import "./report.css";

export const dynamic="force-dynamic";

async function read<T>(url:string):Promise<T>{
  const response=await serverApi(url);
  if(!response?.ok)throw Error("Data unavailable");
  return response.json();
}

async function loadReport(p:Period,doctor:string){
  const doctors=await read<Doctor[]>("/api/v1/catalog/doctors");
  const fetchPage=(a:number,b:number)=>read<Visit[]>("/api/v1/appointments?"+new URLSearchParams({from:new Date(a).toISOString(),to:new Date(b).toISOString()}));
  const current=await loadVisits(p.start,p.end,fetchPage);
  for(const r of current)if(!doctors.some(d=>d.id===r.doctorId))doctors.push({id:r.doctorId,name:"Ngoài danh mục "+(doctors.length+1)});
  if(doctor&&!doctors.some(d=>d.id===doctor))return null;
  const span=p.end-p.start,previous={...p,start:p.start-span,end:p.start};
  const prev=await loadVisits(previous.start,previous.end,fetchPage).then(rows=>summarize(rows,previous,doctors,doctor)).catch(()=>null);
  return {doctors,doctor,cur:summarize(current,p,doctors,doctor),prev};
}

async function readFilters(searchParams:Promise<Query>){
  const q=await searchParams;
  return {q,today:localDay(Date.now())};
}

export default async function Statistics({searchParams}:{searchParams:Promise<Query>}) {
  const session=await getSession();
  if(!session)redirect("/login");
  const {roles}=session.value;
  if(roles.includes("PATIENT"))redirect("/portal");
  if(!roles.includes("CLINIC_MANAGER"))redirect("/dashboard");
  if(roles.includes("DOCTOR"))return <p role="alert">Tài khoản kiêm bác sĩ chỉ xem được lịch cá nhân. Hãy dùng tài khoản quản lý riêng để xem toàn phòng khám.</p>;
  const {q,today}=await readFilters(searchParams);
  const p=Object.values(q).every(value=>typeof value==="string") ? range(q,today) : null;
  if(!p)return <p role="alert">Chọn khoảng thời gian hợp lệ tối đa {MAX_REPORT_DAYS} ngày, không vượt quá hôm nay. <Link href="/statistics">Xem 7 ngày gần nhất</Link></p>;
  let data;
  try {
    data=await loadReport(p,q.doctor||"");
  } catch {
    return <div role="alert" className="soft-card p-5">Không lấy được đầy đủ lịch khám. Hãy chọn khoảng thời gian ngắn hơn hoặc <Link href="/statistics?period=1">xem hôm nay</Link>.</div>;
  }
  if(!data)return <p>Bác sĩ không có trong kỳ này. <Link href="/statistics">Bỏ bộ lọc</Link></p>;
  return <Report today={today} p={p} {...data}/>;
}
