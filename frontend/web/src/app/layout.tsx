import type { Metadata } from "next";
import "./globals.css";
import "./event-theme.css";
import { EventDecor } from "@/components/event-decor";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "Nha Khoa An Tâm | Quản lý phòng khám",
  description: "Hệ thống đặt lịch và quản lý hồ sơ khám nha khoa.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `
          (() => {
            let mode;
            try { mode = localStorage.getItem("antam.appearance"); } catch {}
            document.documentElement.dataset.scheme = mode === "dark" ? "dark" : "light";
          })();
        ` }} />
      </head>
      <body>
        <Providers>{children}</Providers>
        <EventDecor />
      </body>
    </html>
  );
}

