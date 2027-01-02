"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Users, GraduationCap, FileUp, FileText, BellRing, ShieldCheck, Wallet, MessageSquareWarning, Settings, BookOpen, UserPlus, FileBarChart } from "lucide-react";

const NAV_ITEMS = [
  { href: "/uyarilar", label: "Dikkat Panosu", icon: BellRing },
  { href: "/ogrenciler", label: "Öğrenciler", icon: Users },
  { href: "/siniflar", label: "Sınıflar", icon: GraduationCap },
  { href: "/odev-ata", label: "Ödev Ata", icon: FileUp },
  { href: "/calisma-notlari", label: "Çalışma Notları", icon: BookOpen },
  { href: "/odevler", label: "Ödevler", icon: FileText },
  { href: "/haftalik-rapor", label: "Haftalık Rapor", icon: FileBarChart },
  { href: "/kayit-talepleri", label: "Kayıt talepleri", icon: UserPlus },
  { href: "/itirazlar", label: "İtirazlar", icon: MessageSquareWarning },
  { href: "/krediler", label: "Krediler", icon: Wallet },
  { href: "/ayarlar", label: "Ayarlar", icon: Settings },
];

export function SidebarNav({ alertCount = 0, isAdmin = false, objectionCount = 0, regCount = 0 }: { alertCount?: number; isAdmin?: boolean; objectionCount?: number; regCount?: number }) {
  const pathname = usePathname();
  const [count, setCount] = useState(alertCount);
  // Dikkat Panosu açılınca rozet kaybolur
  useEffect(() => {
    if (pathname.startsWith("/uyarilar")) setCount(0);
  }, [pathname]);
  useEffect(() => {
    if (!pathname.startsWith("/uyarilar")) setCount(alertCount);
  }, [alertCount]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <nav className="flex flex-1 flex-col gap-1">
      {(isAdmin ? [...NAV_ITEMS, { href: "/yonetici", label: "Yönetici", icon: ShieldCheck }] : NAV_ITEMS).map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors " +
              (active
                ? "bg-white/[0.12] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
                : "text-signal-200 hover:bg-white/[0.08] hover:text-white")
            }
          >
            <span
              className={
                "flex h-8 w-8 items-center justify-center rounded-lg " +
                (active ? "bg-signal-500 text-white" : "bg-white/[0.06] text-signal-200")
              }
            >
              <item.icon size={17} />
            </span>
            <span className="flex-1">{item.label}</span>
            {item.href === "/kayit-talepleri" && regCount > 0 && (
              <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white" aria-label={`${regCount} onay bekleyen kayıt`}>
                {regCount}
              </span>
            )}
            {item.href === "/itirazlar" && objectionCount > 0 && (
              <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white" aria-label={`${objectionCount} bekleyen itiraz`}>
                {objectionCount}
              </span>
            )}
            {item.href === "/uyarilar" && count > 0 && (
              <span
                className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white"
                aria-label={`${count} öğrenci ilgi bekliyor`}
              >
                {count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
