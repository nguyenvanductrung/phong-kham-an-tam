"use client";

import { useSyncExternalStore } from "react";

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  hourCycle: "h23",
});

function greetingAt(time: number) {
  const hour = Number(clock.format(time));
  if (hour < 5) return "Xin chào";
  if (hour < 11) return "Chào buổi sáng";
  if (hour < 13) return "Chào buổi trưa";
  if (hour < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

function subscribe(refresh: () => void) {
  let timer: number;
  function sync() {
    window.clearTimeout(timer);
    if (document.hidden) return;
    refresh();
    // Vietnam's hour boundaries fall on whole UTC hours.
    timer = window.setTimeout(sync, 3600000 - Date.now() % 3600000);
  }
  sync();
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pageshow", sync);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", sync);
    window.removeEventListener("pageshow", sync);
  };
}

export default function DashboardGreeting({ initialTime }: { initialTime: number }) {
  return useSyncExternalStore(subscribe, () => greetingAt(Date.now()), () => greetingAt(initialTime));
}
