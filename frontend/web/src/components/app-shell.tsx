"use client";

import { ChevronRight, LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Appearance } from "./appearance";
import { EventThemePicker } from "./event-decor";
import { BrandLockup } from "./brand-lockup";
import { SessionProvider, type SessionView } from "@/components/session-context";
import { Button } from "@/components/ui/button";
import { roleLabels, workspaceMenu, workspaceRole } from "@/lib/workspace-roles";
import { cn } from "@/lib/utils";

const workspaceNames: Record<string, string> = {
  RECEPTIONIST: "Quầy lễ tân", DOCTOR: "Không gian bác sĩ", ASSISTANT: "Không gian phụ tá",
  CLINIC_MANAGER: "Quản lý vận hành", SUPER_ADMIN: "Quản trị hệ thống", PATIENT: "Cổng bệnh nhân",
};

export function AppShell({ session, children }: { session: SessionView; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menuDialog = useRef<HTMLDivElement>(null);
  const role = workspaceRole(session.roles);
  const nav = workspaceMenu(session.roles);
  const current = nav.find(item => pathname === item.href || pathname.startsWith(`${item.href}/`));
  const initials = session.fullName.split(/\s+/).slice(-2).map(part => part[0]).join("").toUpperCase();
  const roleNames = session.roles.map(item => roleLabels[item] ?? item).join(" · ");

  useEffect(() => {
    if (!mobileOpen) return;
    const dialog = menuDialog.current;
    const opener = menuButton.current;
    const focusable = () => Array.from(dialog?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], summary, select") ?? [])
      .filter(element => element.getClientRects().length > 0);
    focusable()[0]?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
      if (event.key !== "Tab") return;
      const elements = focusable();
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [mobileOpen]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", headers: { "x-csrf-token": session.csrfToken } }).catch(() => undefined);
    await queryClient.cancelQueries();
    queryClient.clear();
    router.replace("/login");
    router.refresh();
  }

  const sidebar = <aside className="flex h-full min-h-0 flex-col overflow-y-auto border-r border-white/10 bg-[var(--nav)] text-white">
    <div className="px-5 pb-5 pt-6"><BrandLockup inverse /></div>
    <div className="mx-4 border-t border-white/15 px-1 pb-5 pt-5">
      <p className="text-xs font-semibold text-white/65">Không gian làm việc</p>
      <p className="mt-1 text-base font-bold">{workspaceNames[role] ?? "Nhân viên"}</p>
      <p className="mt-1 text-xs text-white/65">Nha khoa An Tâm</p>
    </div>
    <nav className="grid gap-1.5 px-3" aria-label="Điều hướng chính">
      {nav.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return <Link key={href} href={href} prefetch={false} onClick={() => setMobileOpen(false)}
          aria-current={active ? "page" : undefined}
          className={cn("focus-ring flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition",
            active ? "bg-white text-[#17343a] shadow-sm" : "text-white/75 hover:bg-white/10 hover:text-white")}>
          <Icon size={19} strokeWidth={1.8} aria-hidden="true"/><span>{label}</span>
          {active && <ChevronRight className="ml-auto" size={16} aria-hidden="true"/>}
        </Link>;
      })}
    </nav>
    <div className="mt-auto px-3 pb-4 pt-8">
      <div className="border-t border-white/15 px-3 pb-3 pt-4">
        <p className="truncate text-sm font-semibold">{session.fullName}</p>
        <p className="mt-1 text-xs leading-5 text-white/65">{roleNames}</p>
      </div>
      <details className="mx-3 mb-2 rounded-xl px-3 text-sm text-white/80">
        <summary className="cursor-pointer py-3 font-semibold">Tùy chọn giao diện</summary>
        <EventThemePicker/>
      </details>
      <button onClick={logout} className="focus-ring flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-white/75 hover:bg-white/10 hover:text-white"><LogOut size={17}/>Đăng xuất</button>
    </div>
  </aside>;

  return <SessionProvider value={session}>
    <div className="role-workspace min-h-screen lg:grid lg:grid-cols-[252px_minmax(0,1fr)]" data-role={role}>
      <div className="sticky top-0 hidden h-dvh lg:block">{sidebar}</div>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-[#122b2e]/45 lg:hidden" role="presentation" onClick={() => setMobileOpen(false)}>
        <div ref={menuDialog} role="dialog" aria-modal="true" aria-label="Menu làm việc" className="relative h-full w-[min(300px,86vw)]" onClick={event => event.stopPropagation()}>
          <Button variant="ghost" size="icon" className="absolute right-2 top-3 z-10 text-white hover:bg-white/10" onClick={() => setMobileOpen(false)} aria-label="Đóng menu"><X size={18}/></Button>
          {sidebar}
        </div>
      </div>}
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex min-h-[68px] items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--paper)]/95 px-4 backdrop-blur-sm lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <Button ref={menuButton} variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Mở menu" aria-expanded={mobileOpen}><Menu size={19}/></Button>
            <div className="min-w-0"><p className="truncate text-xs text-[var(--muted)]">{workspaceNames[role] ?? "Phòng khám"}</p>
              <p className="mt-1 truncate text-sm font-bold">{current?.label ?? "Nha khoa An Tâm"}</p></div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3"><Appearance/>
            <div className="hidden text-right sm:block"><p className="text-sm font-semibold">{session.fullName}</p><p className="text-xs text-[var(--muted)]">{roleNames}</p></div>
            <div className="flex size-10 items-center justify-center rounded-2xl bg-[var(--teal-soft)] text-xs font-bold text-[var(--teal-dark)]">{initials}</div>
          </div>
        </header>
        <main className="workspace-grid min-h-[calc(100vh-68px)] p-4 pb-24 lg:p-8 lg:pb-10">{children}</main>
      </div>
      <nav className="fixed inset-x-3 bottom-3 z-30 grid grid-cols-3 gap-1 rounded-[20px] border border-[var(--line)] bg-[var(--paper)] p-2 shadow-[var(--shadow-raised)] lg:hidden" aria-label="Điều hướng nhanh trên điện thoại">
        {nav.slice(0, 3).map(({ href, label, icon: Icon }) => <Link key={href} href={href} prefetch={false} aria-current={pathname === href ? "page" : undefined}
          className={cn("focus-ring flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-xs font-semibold",
            pathname === href ? "bg-[var(--teal-soft)] text-[var(--teal-dark)]" : "text-[var(--muted)]")}><Icon size={18}/>{label}</Link>)}
      </nav>
    </div>
  </SessionProvider>;
}
