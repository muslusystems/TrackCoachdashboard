"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";

export default function HesapPage() {
  const [email, setEmail] = useState("");
  const [has, setHas] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; text: string } | null>(null);
  const inp = "flex h-11 w-full rounded-md border border-ink-200 bg-white px-3 text-sm";

  useEffect(() => { fetch("/api/ogrenci/hesap").then((r) => r.json()).then((d) => { setEmail(d.email || ""); setHas(!!d.hasPassword); }).catch(() => {}); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setRes(null);
    const r = await fetch("/api/ogrenci/hesap", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) { setRes({ ok: true, text: "✅ Kaydedildi. Artık e-posta ve şifrenle de giriş yapabilirsin." }); setHas(true); setPassword(""); }
    else setRes({ ok: false, text: d.error || "Kaydedilemedi" });
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink-900">Hesabım</h1>
        <p className="mt-1 text-sm text-ink-400">E-posta ve şifre belirle; Telegram olmadan da giriş yapabilirsin.</p>
      </div>
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={save} className="max-w-sm space-y-3">
            <input className={inp} type="email" placeholder="E-posta" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            <input className={inp} type="password" placeholder={has ? "Yeni şifre (en az 8 karakter)" : "Şifre (en az 8 karakter)"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
            {res && <p className={"text-sm " + (res.ok ? "text-progress-700" : "text-red-600")}>{res.text}</p>}
            <button disabled={busy} className="rounded-xl bg-signal-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{busy ? "Kaydediliyor…" : has ? "Güncelle" : "Kaydet"}</button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
