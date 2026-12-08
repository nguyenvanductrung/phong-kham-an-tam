"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Activity, CalendarDays, ChevronRight, ClipboardList, LayoutDashboard, LogOut, Menu, Settings2, ShieldCheck, Stethoscope, UsersRound, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SessionProvider, type SessionView } from "@/components/session-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { isPatientAccount, sameRoles } from "@/lib/role-policy";

const staffNav = [
  { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/patients", label: "Bệnh nhân", icon: UsersRound },
  { href: "/appointments", label: "Lịch hẹn", icon: CalendarDays },
  { href: "/clinical", label: "Bệnh án", icon: Stethoscope },
  { href: "/catalog", label: "Danh mục", icon: ClipboardList },
  { href: "/accounts", label: "Tài khoản", icon: ShieldCheck },
];
const patientNav = [
  { href: "/portal", label: "Trang của tôi", icon: LayoutDashboard },
  { href: "/appointments", label: "Lịch hẹn", icon: CalendarDays },
  { href: "/records", label: "Kết quả khám", icon: ClipboardList },
];
const roleLabels:Record<string,string>={SUPER_ADMIN:"Quản trị hệ thống",CLINIC_MANAGER:"Quản lý phòng khám",DOCTOR:"Bác sĩ",RECEPTIONIST:"Lễ tân",ASSISTANT:"Phụ tá",PATIENT:"Bệnh nhân"};

export function AppShell({session:initialSession,children}:{session:SessionView;children:React.ReactNode}){
  const pathname=usePathname();const router=useRouter();const queryClient=useQueryClient();const [mobileOpen,setMobileOpen]=useState(false);const [logoutPending,setLogoutPending]=useState(false);const [logoutError,setLogoutError]=useState("");const initialSessionKey=`${initialSession.userId}|${initialSession.csrfToken}|${[...initialSession.roles].sort().join("|")}`;const [syncedSession,setSyncedSession]=useState<{key:string;value:SessionView}|null>(null);const session=syncedSession?.key===initialSessionKey?syncedSession.value:initialSession;const sessionRef=useRef(initialSession);const syncSequence=useRef(0);const isPatient=isPatientAccount(session.roles);
  useEffect(()=>{sessionRef.current=session;},[session]);
  useEffect(()=>{
    let active=true;
    const expire=async(requestId?:number)=>{await queryClient.cancelQueries();if(requestId!==undefined&&(!active||requestId!==syncSequence.current))return;queryClient.clear();router.replace("/login?reason=expired");router.refresh();};
    const sync=async()=>{
      const requestId=++syncSequence.current;
      const request=(async()=>{
        let response:Response;
        try{response=await fetch("/api/auth/session",{cache:"no-store"});}catch{return;}
        if(response.status===503)return;
        if(response.status===401){if(active&&requestId===syncSequence.current)await expire(requestId);return;}
        if(!response.ok)return;
        const result=await response.json().catch(()=>null) as {authenticated?:boolean;userId?:string;fullName?:string;roles?:string[];csrfToken?:string}|null;
        if(!result?.authenticated||!result.userId||!result.fullName||!Array.isArray(result.roles)||!result.csrfToken){if(active&&requestId===syncSequence.current)await expire(requestId);return;}
        const current=sessionRef.current;
        if(result.userId!==current.userId){if(active&&requestId===syncSequence.current)await expire(requestId);return;}
        const rolesChanged=!sameRoles(current.roles,result.roles);
        const next={userId:result.userId,fullName:result.fullName,roles:result.roles,csrfToken:result.csrfToken};
        if(!active||requestId!==syncSequence.current)return;
        sessionRef.current=next;setSyncedSession({key:initialSessionKey,value:next});
        if(rolesChanged){
          await queryClient.cancelQueries();queryClient.clear();router.refresh();
          const path=window.location.pathname;const patient=isPatientAccount(next.roles);
          if(patient&&!path.startsWith("/portal")&&path!=="/appointments")router.replace("/portal");
          else if(!patient&&(path.startsWith("/portal")||path.startsWith("/records")))router.replace("/dashboard");
          else if(path.startsWith("/clinical")&&!next.roles.includes("DOCTOR"))router.replace("/dashboard");
        }
      })();
      await request;
    };
    const changed=()=>{void sync();};
    const expired=()=>{void expire();};
    void sync();window.addEventListener("focus",changed);window.addEventListener("clinic:session-changed",changed);window.addEventListener("clinic:session-expired",expired);
    return()=>{active=false;window.removeEventListener("focus",changed);window.removeEventListener("clinic:session-changed",changed);window.removeEventListener("clinic:session-expired",expired);};
  },[initialSessionKey,queryClient,router]);
  const roleSet=new Set(session.roles);
  const nav=isPatient?patientNav:staffNav.filter(item=>
    (item.href!=="/patients"||["SUPER_ADMIN","CLINIC_MANAGER","RECEPTIONIST"].some(role=>roleSet.has(role)))&&
    (item.href!=="/clinical"||roleSet.has("DOCTOR"))&&
    (item.href!=="/catalog"||["SUPER_ADMIN","CLINIC_MANAGER"].some(role=>roleSet.has(role)))&&
    (item.href!=="/accounts"||["SUPER_ADMIN","CLINIC_MANAGER"].some(role=>roleSet.has(role)))
  );
  const current=nav.find(item=>pathname===item.href||pathname.startsWith(`${item.href}/`));
  const initials=session.fullName.split(/\s+/).slice(-2).map(part=>part[0]).join("").toUpperCase();
  async function logout(){if(logoutPending)return;setLogoutPending(true);setLogoutError("");let response:Response|null=null;try{response=await fetch("/api/auth/logout",{method:"POST",headers:{"x-csrf-token":sessionRef.current.csrfToken}});}catch{/* report below */}if(!response?.ok){setLogoutError("Không thể đăng xuất lúc này. Hãy thử lại.");setLogoutPending(false);return;}await queryClient.cancelQueries();queryClient.clear();router.replace("/login?loggedOut=1");router.refresh();}
  const sidebar=<aside className="flex h-full flex-col border-r border-white/10 bg-[var(--nav)] text-white">
    <div className="flex h-[78px] items-center gap-3 px-6">
      <div className="relative flex size-10 items-center justify-center rounded-[15px] bg-[#dceee5] text-[var(--teal-dark)]"><Activity size={21}/><span className="absolute -bottom-1 -right-1 size-2.5 rounded-full border-2 border-[var(--nav)] bg-[var(--coral)]"/></div>
      <div><p className="text-sm font-bold tracking-[.12em]">AN TÂM</p><p className="mt-0.5 text-[10px] font-semibold tracking-[.16em] text-white/60">NHA KHOA</p></div>
    </div>
    <div className="mx-4 mb-3 mt-7 rounded-2xl border border-white/10 bg-white/[.055] px-4 py-3">
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.12em] text-white/50"><span className="size-1.5 rounded-full bg-[#7fd0ac]"/> Một cơ sở</div>
      <p className="mt-2 text-sm font-semibold">Nha khoa An Tâm</p><p className="mt-0.5 text-xs text-white/55">Hồ Chí Minh</p>
    </div>
    <p className="px-6 pb-2 pt-5 text-[10px] font-bold uppercase tracking-[.16em] text-white/40">Không gian làm việc</p>
    <nav className="grid gap-1 px-3" aria-label="Điều hướng chính">
      {nav.map(({href,label,icon:Icon})=>{const active=pathname===href||pathname.startsWith(`${href}/`);return <Link key={href} href={href} prefetch={false} onClick={()=>setMobileOpen(false)} className={cn("focus-ring flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-[13px] font-semibold transition",active?"bg-white text-[#17343a] shadow-sm":"text-white/65 hover:bg-white/8 hover:text-white")} aria-current={active?"page":undefined}><Icon size={17} strokeWidth={1.8}/><span>{label}</span>{active?<ChevronRight className="ml-auto" size={15}/>:null}</Link>})}
    </nav>
    {!isPatient&&session.roles.some(role=>["SUPER_ADMIN","CLINIC_MANAGER"].includes(role))?<div className="mt-auto px-3 pb-3"><div className="mb-3 border-t border-white/10"/><Link href="/catalog" prefetch={false} className="focus-ring flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-xs font-semibold text-white/65 hover:bg-white/8 hover:text-white"><Settings2 size={16}/>Cấu hình</Link></div>:<div className="mt-auto px-5 pb-4 pt-8"><div className="rounded-2xl border border-white/8 bg-white/[.055] p-3.5"><div className="flex size-8 items-center justify-center rounded-xl bg-white/10 text-[#a7ded0]"><ShieldCheck size={16}/></div><p className="mt-3 text-xs font-semibold">Thông tin được bảo vệ</p><p className="mt-1 text-[11px] leading-5 text-white/65">Chỉ người được phân quyền mới xem được hồ sơ.</p></div></div>}
    <button onClick={logout} disabled={logoutPending} className="focus-ring mx-3 mb-2 flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-xs font-semibold text-white/65 transition hover:bg-white/8 hover:text-white disabled:opacity-50"><LogOut size={16}/>{logoutPending?"Đang đăng xuất…":"Đăng xuất"}</button>
    <div className="border-t border-white/10 px-4 py-3 text-[11px] text-white/45">© 2026 Nha khoa An Tâm</div>
  </aside>;
  return <SessionProvider value={session}><div className="min-h-screen lg:grid lg:grid-cols-[252px_minmax(0,1fr)]">
    <div className="hidden lg:block">{sidebar}</div>
    {mobileOpen?<div className="fixed inset-0 z-40 bg-[#122b2e]/45 lg:hidden" role="presentation" onClick={()=>setMobileOpen(false)}><div className="relative h-full w-[min(300px,86vw)]" onClick={e=>e.stopPropagation()}><Button variant="ghost" size="icon" className="absolute right-2 top-4 z-10 text-white hover:bg-white/10 hover:text-white" onClick={()=>setMobileOpen(false)} aria-label="Đóng menu"><X size={18}/></Button>{sidebar}</div></div>:null}
    <div className="min-w-0">{logoutError?<div role="alert" className="border-b border-[#efd1ca] bg-[#fff4f1] px-4 py-2 text-xs text-[#a64f40] lg:px-8">{logoutError}</div>:null}<header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-[var(--line)] bg-[var(--paper)]/95 px-4 backdrop-blur-sm lg:px-8">
      <div className="flex items-center gap-3"><Button variant="ghost" size="icon" className="lg:hidden" onClick={()=>setMobileOpen(true)} aria-label="Mở menu"><Menu size={19}/></Button><div><p className="text-xs text-[var(--muted)]">Phòng khám / {current?.label??"Không gian làm việc"}</p><p className="mt-1 text-sm font-bold">{current?.label??"Nha khoa An Tâm"}</p></div></div>
      <div className="flex items-center gap-3"><div className="hidden text-right sm:block"><p className="text-xs font-bold">{session.fullName}</p><p className="mt-1 text-[10px] text-[var(--muted)]">{session.roles.map((role)=>roleLabels[role]??role).join(" · ")||"Nhân viên"}</p></div><div className="flex size-10 items-center justify-center rounded-2xl bg-[#e5f3ef] text-xs font-bold text-[#176e62]">{initials}</div><Button variant="ghost" size="icon" className="hidden sm:inline-flex" onClick={logout} disabled={logoutPending} aria-label="Đăng xuất"><LogOut size={17}/></Button></div>
    </header><main className="workspace-grid min-h-[calc(100vh-76px)] p-4 pb-24 lg:p-8 lg:pb-10">{children}</main></div>
    <nav className="fixed inset-x-3 bottom-3 z-30 grid grid-cols-3 gap-1 rounded-[20px] border border-[var(--line)] bg-[var(--paper)] p-2 shadow-[var(--shadow-raised)] lg:hidden" aria-label="Điều hướng nhanh trên điện thoại">{nav.slice(0,3).map(({href,label,icon:Icon})=><Link key={href} href={href} prefetch={false} className={cn("focus-ring flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold",pathname===href?"bg-[var(--teal-soft)] text-[var(--teal-dark)]":"text-[var(--muted)]")}><Icon size={17}/>{label}</Link>)}</nav>
  </div></SessionProvider>;
}

