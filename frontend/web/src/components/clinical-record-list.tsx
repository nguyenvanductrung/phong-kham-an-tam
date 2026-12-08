"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Stethoscope } from "lucide-react";
import { useApi } from "@/components/use-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/components/session-context";
import { formatDate } from "@/lib/utils";

type RecordSummary = { id: string; recordNumber: string; patientId: string; appointmentId: string; doctorId: string; visitAt: string; status: "DRAFT" | "SIGNED"; amendsRecordId: string | null; version: number };
type RecordPage = { items: RecordSummary[]; page: number; size: number; hasNext: boolean };

function clinicInstant(date: string, end = false) {
  if (!date) return undefined;
  const value = new Date(`${date}T00:00:00+07:00`);
  if (end) value.setDate(value.getDate() + 1);
  return value.toISOString();
}

export function ClinicalRecordList() {
  const api = useApi(); const session = useSession(); const router = useRouter(); const pathname = usePathname(); const search = useSearchParams();
  const page = Math.max(0, Number(search.get("page") ?? 0) || 0);
  const fromDate = search.get("from") ?? ""; const toDate = search.get("to") ?? "";
  const status = search.get("status") ?? ""; const kind = search.get("kind") ?? ""; const q = search.get("q") ?? ""; const patientId = search.get("patientId") ?? "";
  const query = useMemo(() => ({ from: clinicInstant(fromDate), to: clinicInstant(toDate, true), status, kind, q, patientId, page, size: 20 }), [fromDate, toDate, status, kind, q, patientId, page]);
  const records = useQuery({ queryKey: ["clinical-record-list", session.userId, query], queryFn: ({ signal }) => {
    const params = new URLSearchParams({ page: String(page), size: "20" });
    if (query.from) params.set("from", query.from); if (query.to) params.set("to", query.to);
    if (status) params.set("status", status); if (kind) params.set("kind", kind); if (q.trim()) params.set("q", q.trim());
    if (patientId) params.set("patientId", patientId);
    return api<RecordPage>(`/api/v1/clinical/records?${params}`, { signal });
  } });

  function update(values: Record<string, string>) {
    const next = new URLSearchParams(search.toString());
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (Object.keys(values).some((key) => key !== "page")) next.set("page", "0");
    router.push(`${pathname}?${next.toString()}`);
  }

  return <div className="mx-auto max-w-[1400px]">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">Không gian lâm sàng</p><h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">Bệnh án đã lập</h1><p className="mt-2 text-sm text-[var(--muted)]">Tìm hồ sơ của bác sĩ phụ trách, gồm cả lượt khám đã hoàn tất.</p></div><Link href="/clinical?tab=queue"><Button variant="secondary"><Stethoscope size={16}/>Hàng đợi khám</Button></Link></div>
    <section className="soft-card mt-6 p-4 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <label className="grid gap-1 text-xs font-semibold">Từ ngày<Input type="date" value={fromDate} onChange={(event) => update({ from: event.target.value })}/></label>
        <label className="grid gap-1 text-xs font-semibold">Đến ngày<Input type="date" value={toDate} onChange={(event) => update({ to: event.target.value })}/></label>
        <label className="grid gap-1 text-xs font-semibold">Trạng thái<select className="focus-ring min-h-10 rounded-xl border border-[var(--line)] bg-white px-3 text-sm" value={status} onChange={(event) => update({ status: event.target.value })}><option value="">Tất cả</option><option value="DRAFT">Nháp</option><option value="SIGNED">Đã chốt</option></select></label>
        <label className="grid gap-1 text-xs font-semibold">Loại hồ sơ<select className="focus-ring min-h-10 rounded-xl border border-[var(--line)] bg-white px-3 text-sm" value={kind} onChange={(event) => update({ kind: event.target.value })}><option value="">Tất cả</option><option value="ORIGINAL">Gốc</option><option value="AMENDMENT">Bổ sung</option></select></label>
        <label className="grid gap-1 text-xs font-semibold sm:col-span-2">Mã bệnh án<div className="relative"><Search size={15} className="absolute left-3 top-3 text-[var(--muted)]"/><Input className="pl-9" value={q} onChange={(event) => update({ q: event.target.value })} placeholder="Tìm mã hồ sơ"/></div></label>
      </div>
    </section>
    <section className="soft-card mt-4 overflow-hidden">
      {records.isPending ? <p className="p-8 text-center text-sm text-[var(--muted)]">Đang tải bệnh án…</p> : null}
      {records.isError ? <div role="alert" className="p-8 text-center text-sm text-[#a64f40]">Không tải được danh sách bệnh án.<div className="mt-3"><Button size="sm" variant="secondary" onClick={() => void records.refetch()}>Thử lại</Button></div></div> : null}
      {records.data?.items.length === 0 ? <div className="p-10 text-center text-sm text-[var(--muted)]">Không có bệnh án phù hợp với bộ lọc.</div> : null}
      <div className="divide-y divide-[var(--line)]">{records.data?.items.map((record) => <Link key={record.id} href={`/clinical/records/${record.id}?returnTo=${encodeURIComponent(`${pathname}?${search.toString()}`)}`} className="focus-ring grid gap-2 px-4 py-4 transition hover:bg-[#f7fbfa] sm:grid-cols-[1.2fr_1fr_1fr_auto] sm:items-center sm:px-5">
        <span><b className="text-sm">{record.recordNumber}</b><span className="ml-2 text-xs text-[var(--muted)]">{record.amendsRecordId ? "Bản bổ sung" : "Hồ sơ gốc"}</span></span>
        <span className="text-xs text-[var(--muted)]">Khám {formatDate(record.visitAt)}</span><span className="text-[11px] text-[var(--muted)]">Mã BN {record.patientId.slice(0, 8)} · v{record.version}</span><Badge value={record.status}/>
      </Link>)}</div>
      <div className="flex items-center justify-between border-t border-[var(--line)] px-4 py-3"><span className="text-xs text-[var(--muted)]">Trang {page + 1}</span><div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page === 0} onClick={() => update({ page: String(page - 1) })}>Trước</Button><Button size="sm" variant="secondary" disabled={!records.data?.hasNext} onClick={() => update({ page: String(page + 1) })}>Tiếp</Button></div></div>
    </section>
  </div>;
}
