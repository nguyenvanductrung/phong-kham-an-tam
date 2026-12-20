"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

const key = "antam.appearance";
const eventName = "antam:appearance";
const isDark = () => document.documentElement.dataset.scheme === "dark";
const serverSnapshot = () => false;

function subscribe(notify: () => void) {
  function sync(event: StorageEvent) {
    if (event.key !== key && event.key !== null) return;
    document.documentElement.dataset.scheme = event.newValue === "dark" ? "dark" : "light";
    notify();
  }
  window.addEventListener(eventName, notify);
  window.addEventListener("storage", sync);
  return () => {
    window.removeEventListener(eventName, notify);
    window.removeEventListener("storage", sync);
  };
}

function toggle() {
  const mode = isDark() ? "light" : "dark";
  document.documentElement.dataset.scheme = mode;
  window.dispatchEvent(new Event(eventName));
  try { localStorage.setItem(key, mode); } catch { /* Keep the selection in this tab. */ }
}

export function Appearance() {
  const dark = useSyncExternalStore(subscribe, isDark, serverSnapshot);
  const label = dark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối";
  return (
    <button type="button" className="appearance" aria-label={label} title={label} onClick={toggle}>
      <Moon size={19} aria-hidden="true" />
      <Sun size={19} aria-hidden="true" />
    </button>
  );
}
