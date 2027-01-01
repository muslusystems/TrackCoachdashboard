"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Clock, CheckCircle2, TrendingUp, BookOpen, UserCog } from "lucide-react";

const ITEMS = [
  { href: "/ogrenci", label: "Ana sayfa", icon: Home, exact: true },
  { href: "/ogrenci/bekleyen", label: "Bekleyen Ödevler", icon: Clock },
  { href: "/ogrenci/teslimler", label: "Teslim Edilenler", icon: CheckCircle2 },
  { href: "/ogrenci/notlar", label: "Çalışma Notları", icon: BookOpen },
  { href: "/ogrenci/durum", label: "Durumum", icon: TrendingUp },
  { href: "/ogrenci/hesap", label: "Hesabım", icon: UserCog },
];

export function StudentNav({ pendingCount = 0, noteCount = 0 }: { pendingCount?: number; noteCount?: number }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-1 md:flex-col">
      {ITEMS.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={
              "flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors " +
              (active
                ? "bg-white/[0.12] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
                : "text-signal-200 hover:bg-white/[0.08] hover:text-white")
            }
          >
            <Icon size={18} />
            <span className="flex-1 whitespace-nowrap">{item.label}</span>
            {item.href === "/ogrenci/notlar" && noteCount > 0 && (
              <span className="rounded-full bg-signal-500 px-2 py-0.5 text-xs font-semibold text-white">{noteCount}</span>
            )}
            {item.href === "/ogrenci/bekleyen" && pendingCount > 0 && (
              <span className="rounded-full bg-pending-500 px-2 py-0.5 text-xs font-semibold text-white">{pendingCount}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
