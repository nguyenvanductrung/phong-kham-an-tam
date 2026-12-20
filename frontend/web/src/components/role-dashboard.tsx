"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Check, ClipboardList, Clock3, Search, ShieldCheck, Stethoscope, UsersRound } from "lucide-react";
import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { useSession } from "@/components/session-context";
import { useApi } from "@/components/use-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { roleLabels, workspaceRole } from "@/lib/workspace-roles";
import type { components } from "@/lib/api.generated";

type Appointment = components["schemas"]["AppointmentSummary"];
type Account = components["schemas"]["UserAccount"];
type Doctor = { id: string; name: string };
type Chair = { id: string; name: string };

function clinicDay() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => parts.find(item => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function RoleDashboard() {
  const { roles, fullName } = useSession();
  const role = workspaceRole(roles);
  const api = useApi();
  const cache = useQueryClient();
  const [day, setDay] = useState(clinicDay);
  useEffect(() => {
    const timer = window.setInterval(() => setDay(clinicDay()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const [filter, setFilter] = useState("");
  const [notice, setNotice] = useState("");
  const start = new Date(`${day}T00:00:00+07:00`);
  const end = new Date(start.getTime() + 86400000);
  const admin = role === "SUPER_ADMIN";
  const visits = useQuery({
    queryKey: ["role-dashboard", day],
    queryFn: ({ signal }) => api<Appointment[]>(`/api/v1/appointments?from=${encodeURIComponent(start.toISOString())}&to=${encodeURIComponent(end.toISOString())}`, { signal }),
    enabled: !admin,
    refetchInterval: 60_000,
  });
  const doctors = useQuery({ queryKey: ["catalog", "doctors"], queryFn: ({ signal }) => api<Doctor[]>("/api/v1/catalog/doctors", { signal }), enabled: role === "CLINIC_MANAGER" || role === "ASSISTANT" || role === "RECEPTIONIST" });
  const chairs = useQuery({ queryKey: ["catalog", "chairs"], queryFn: ({ signal }) => api<Chair[]>("/api/v1/catalog/chairs", { signal }), enabled: role === "ASSISTANT" });
  const accounts = useQuery({ queryKey: ["dashboard-accounts"], queryFn: ({ signal }) => api<Account[]>("/api/v1/admin/users", { signal }), enabled: admin });
  const catalog = useQuery({
    queryKey: ["admin-scheduling-catalog"],
    queryFn: ({ signal }) => api<{ doctorLeaves: { status: string }[] }>("/api/v1/admin/scheduling/catalog", { signal }),
    enabled: role === "CLINIC_MANAGER",
  });
  const command = useMutation({
    mutationFn: ({ id, type }: { id: string; type: string }) => api<Appointment>(`/api/v1/appointments/${id}/commands`, {
      method: "POST", headers: { "Idempotency-Key": crypto.randomUUID() }, body: JSON.stringify({ type }),
    }),
    onSuccess: async () => {
      setNotice("Đã cập nhật lịch hẹn.");
      await Promise.all(["role-dashboard", "appointments", "clinical-appointments"].map(key => cache.invalidateQueries({ queryKey: [key] })));
    },
    onError: error => setNotice(error.message),
  });

  const titles: Record<string, string> = {
    RECEPTIONIST: "Quầy tiếp đón hôm nay", DOCTOR: "Lịch khám của tôi", ASSISTANT: "Điều phối ghế khám",
    CLINIC_MANAGER: "Tổng quan vận hành", SUPER_ADMIN: "Quản trị hệ thống",
  };
  const metrics: Record<string, [string, string][]> = {
    RECEPTIONIST: [["Chờ xác nhận", "BOOKED"], ["Chờ đến", "CONFIRMED"], ["Đã tiếp đón", "ARRIVED"], ["Đang khám", "IN_PROGRESS"]],
    DOCTOR: [["Đang khám", "IN_PROGRESS"], ["Chờ khám", "ARRIVED"], ["Sắp tới", "CONFIRMED"], ["Hoàn tất", "COMPLETED"]],
    ASSISTANT: [["Chờ tiếp đón", "CONFIRMED"], ["Đã đến", "ARRIVED"], ["Đang khám", "IN_PROGRESS"], ["Hoàn tất", "COMPLETED"]],
    CLINIC_MANAGER: [["Chờ xác nhận", "BOOKED"], ["Đang khám", "IN_PROGRESS"], ["Hoàn tất", "COMPLETED"], ["Vắng mặt", "NO_SHOW"]],
  };
  const priority = role === "DOCTOR" ? ["IN_PROGRESS", "ARRIVED", "CONFIRMED", "BOOKED", "COMPLETED"] : ["BOOKED", "CONFIRMED", "ARRIVED", "IN_PROGRESS", "COMPLETED"];
  const rows = (visits.data ?? []).filter(item => !filter || item.status === filter).sort((a, b) => {
    const rank = (status: string) => priority.includes(status) ? priority.indexOf(status) : 99;
    if (role === "ASSISTANT" && a.chairId !== b.chairId) {
      return (chairNamesForSort(a.chairId, chairs.data) ?? a.chairId).localeCompare(chairNamesForSort(b.chairId, chairs.data) ?? b.chairId);
    }
    if (role === "ASSISTANT") return a.scheduledAt.localeCompare(b.scheduledAt);
    return rank(a.status) - rank(b.status) || a.scheduledAt.localeCompare(b.scheduledAt);
  });
  const doctorNames = new Map((doctors.data ?? []).map(item => [item.id, item.name]));
  const chairNames = new Map((chairs.data ?? []).map(item => [item.id, item.name]));
  const canConfirm = ["RECEPTIONIST", "CLINIC_MANAGER"].includes(role);
  const canCheckIn = canConfirm || role === "ASSISTANT";
  const canBook = canConfirm;
  const dateLabel = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "full" }).format(start);

  return <div className="mx-auto max-w-[1400px]">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="role-dashboard-heading"><p className="eyebrow">{dateLabel}</p><h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">{titles[role] ?? "Tổng quan"}</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">Xin chào {fullName}. {admin ? "Theo dõi tài khoản và quyền truy cập." : role === "DOCTOR" ? "Theo dõi các lượt khám được phân công." : "Theo dõi công việc của phòng khám trong ngày."}</p></div>
      <div className="flex flex-wrap gap-2">
        {canBook && <><Link className="role-action" href="/appointments?create=1">Tạo lịch hẹn</Link><Link className="role-action secondary" href="/patients?create=1">Thêm bệnh nhân</Link></>}
        {admin && <Link className="role-action" href="/accounts?create=1">Tạo tài khoản</Link>}
        {role === "CLINIC_MANAGER" && <Link className="role-action" href="/statistics">Xem thống kê</Link>}
        {role === "ASSISTANT" && <Link className="role-action" href="/appointments">Mở lịch khám</Link>}
      </div>
    </div>
    {role === "RECEPTIONIST" && <form action="/patients" className="mt-5 flex max-w-lg gap-2">
      <label className="relative flex-1"><Search size={17} className="absolute left-3 top-3.5 text-[var(--muted)]"/>
        <input name="q" required placeholder="Tìm tên, mã hoặc số điện thoại" aria-label="Tìm bệnh nhân" className="min-h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] pl-10 pr-3 text-sm"/>
      </label>
      <Button type="submit" variant="secondary">Tìm</Button>
    </form>}
    {admin ? <section className="soft-card mt-7 p-6">
      <div className="flex items-center gap-3"><ShieldCheck className="text-[var(--teal)]"/><h2 className="text-lg font-bold">Tài khoản & quyền</h2></div>
      {accounts.isLoading && <p className="mt-4 text-sm">Đang tải tài khoản…</p>}
      {accounts.isError && <div role="alert" className="mt-4"><Button variant="secondary" onClick={() => void accounts.refetch()}>Thử tải lại tài khoản</Button></div>}
      {accounts.data && <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {[["Tài khoản hiển thị", accounts.data.length], ["Hoạt động", accounts.data.filter(a => a.status === "ACTIVE").length], ["Đã khóa / vô hiệu", accounts.data.filter(a => a.status !== "ACTIVE").length]].map(([label, value]) =>
          <div key={label} className="rounded-xl bg-[var(--teal-soft)] p-4"><p className="text-sm text-[var(--muted)]">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p></div>)}
        <p className="text-xs text-[var(--muted)] sm:col-span-3">Thống kê trên tối đa 200 tài khoản trả về.</p>
      </div>}
      <Link href="/accounts" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[var(--teal-dark)]">Quản lý tài khoản <ArrowRight size={16}/></Link>
      {accounts.data && <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--line)] pt-4">
        {Object.entries(roleLabels).map(([key, label]) => <span key={key} className="rounded-lg bg-[var(--teal-soft)] px-3 py-2 text-xs font-semibold">{label} · {accounts.data.filter(account => account.roles.includes(key as Account["roles"][number])).length}</span>)}
      </div>}
    </section> : <>
      <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(metrics[role] ?? []).map(([label, status], index) => <button key={status} type="button" aria-pressed={filter === status}
          onClick={() => setFilter(filter === status ? "" : status)}
          className={`soft-card p-5 text-left transition hover:border-[var(--teal)] ${filter === status ? "ring-2 ring-[var(--teal)]" : ""}`}>
          <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-[var(--muted)]">{label}</span>
            {index === 0 ? <Clock3 size={19} className="text-[var(--teal)]"/> : <CalendarDays size={19} className="text-[var(--teal)]"/>}</div>
          <p className="mt-3 text-3xl font-semibold">{visits.data ? visits.data.filter(item => item.status === status).length : "—"}</p>
        </button>)}
      </div>
      {visits.data && visits.data.length >= 500 && <p className="mt-3 text-sm text-[var(--muted)]">Số liệu dựa trên tối đa 500 lịch đầu tiên trong ngày.</p>}
      <section className="soft-card mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-4">
          <div><h2 className="text-lg font-bold">{role === "DOCTOR" ? "Hàng đợi khám" : role === "ASSISTANT" ? "Lịch theo ghế" : "Lịch cần theo dõi"}</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">{filter ? "Đang lọc theo trạng thái đã chọn" : "Các lượt được ưu tiên theo trạng thái và giờ hẹn"}</p></div>
          {filter && <Button variant="secondary" size="sm" onClick={() => setFilter("")}>Bỏ lọc</Button>}
          <Link href="/appointments" className="inline-flex items-center gap-1 text-sm font-bold text-[var(--teal-dark)]">Mở lịch <ArrowRight size={16}/></Link>
        </div>
        {visits.isLoading && <p className="p-6 text-sm">Đang tải lịch…</p>}
        {visits.isError && <div role="alert" className="p-6 text-sm">Không tải được lịch. <Button variant="secondary" size="sm" onClick={() => void visits.refetch()}>Thử lại</Button></div>}
        {notice && <p role="status" className="px-5 py-3 text-sm">{notice}</p>}
        {visits.data && rows.length === 0 && <p className="p-10 text-center text-sm text-[var(--muted)]">Chưa có lượt khám phù hợp hôm nay.</p>}
        <div className="divide-y divide-[var(--line)]">{rows.map((item, index) => <Fragment key={item.id}>
          {role === "ASSISTANT" && (index === 0 || rows[index - 1].chairId !== item.chairId) && <h3 className="bg-[var(--teal-soft)] px-5 py-2 text-sm font-bold">{chairNames.get(item.chairId) ?? "Ghế khám"}</h3>}
          <article className="flex flex-wrap items-center gap-4 px-5 py-4">
          <div className="min-w-16"><p className="font-bold">{new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" }).format(new Date(item.scheduledAt))}</p><p className="text-xs text-[var(--muted)]">{item.durationMinutes} phút</p></div>
          <div className="min-w-[140px] flex-1"><p className="font-semibold">{item.serviceName ?? "Lượt khám"}</p>
            <p className="mt-1 text-xs text-[var(--muted)]">{item.appointmentNumber}{doctorNames.get(item.doctorId) ? ` · ${doctorNames.get(item.doctorId)}` : ""}{role === "ASSISTANT" ? ` · ${chairNames.get(item.chairId) ?? "Ghế khám"}` : ""}</p></div>
          <Badge value={item.status}/>
          {canConfirm && item.status === "BOOKED" && <Button size="sm" disabled={command.isPending} onClick={() => command.mutate({ id: item.id, type: "CONFIRM" })}><Check size={15}/>Xác nhận</Button>}
          {canCheckIn && item.status === "CONFIRMED" && <Button size="sm" disabled={command.isPending} onClick={() => command.mutate({ id: item.id, type: "CHECK_IN" })}><Check size={15}/>Tiếp đón</Button>}
          {role === "DOCTOR" && ["ARRIVED", "IN_PROGRESS", "COMPLETED"].includes(item.status) && <Link className="role-action" href={`/clinical?appointmentId=${item.id}&date=${day}`}><Stethoscope size={15}/>{item.status === "ARRIVED" ? "Bắt đầu khám" : item.status === "COMPLETED" ? "Xem bệnh án" : "Mở bệnh án"}</Link>}
        </article></Fragment>)}</div>
      </section>
      {role === "CLINIC_MANAGER" && <div className="mt-5 flex flex-wrap gap-3">
        <Link className="role-action secondary" href="/catalog"><ClipboardList size={16}/>Danh mục & ca làm</Link>
        <Link className="role-action secondary" href="/catalog?tab=exceptions"><CalendarDays size={16}/>{catalog.data ? `${catalog.data.doctorLeaves.filter(leave => leave.status === "PENDING").length} yêu cầu nghỉ chờ duyệt` : "Lịch nghỉ & đóng cửa"}</Link>
        <Link className="role-action secondary" href="/accounts"><UsersRound size={16}/>Quản lý tài khoản</Link>
      </div>}
    </>}
  </div>;
}

function chairNamesForSort(id: string, chairs: Chair[] | undefined) {
  return chairs?.find(chair => chair.id === id)?.name;
}
