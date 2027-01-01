"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

const inp = "flex h-11 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-signal-400";

function Form() {
  const k = useSearchParams().get("k") || "";
  const [coach, setCoach] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch("/api/kayit?k=" + encodeURIComponent(k)).then(async (r) => {
      const d = await r.json().catch(() => ({}));
      if (r.ok) setCoach(d.coach); else setBad(true);
    }).catch(() => setBad(true));
  }, [k]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const r = await fetch("/api/kayit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ coachId: k, name, email, password }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) setDone(true); else setErr(d.error || "Kayıt oluşturulamadı");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-night-900 via-night-800 to-signal-800 px-4 py-8">
      <div className="w-full max-w-sm rounded-card bg-white p-8 shadow-pop">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-signal-400 to-signal-700 font-display text-xl font-semibold text-white shadow-card">T</span>
        <h1 className="text-center font-display text-2xl font-semibold text-ink-900">Öğrenci kaydı</h1>
        {bad ? (
          <p className="mt-4 text-center text-sm text-pending-700">Bu kayıt bağlantısı geçersiz. Koçundan yeni bir bağlantı iste.</p>
        ) : done ? (
          <div className="mt-4 space-y-3 text-center text-sm text-ink-600">
            <p className="text-lg">✅</p>
            <p><b>Kaydın alındı.</b> Koçun onayladıktan sonra e-posta ve şifrenle giriş yapabilirsin.</p>
            <Link href="/login?rol=ogrenci" className="inline-block text-signal-700 underline">Giriş sayfasına git</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <p className="text-center text-sm text-ink-400">{coach ? `${coach} koçunun öğrencisi olarak kayıt oluyorsun.` : "Yükleniyor…"}</p>
            <input className={inp} placeholder="Ad soyad" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} required />
            <input className={inp} type="email" placeholder="E-posta" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            <input className={inp} type="password" placeholder="Şifre (en az 8 karakter)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
            {err && <p className="text-sm text-red-600">{err}</p>}
            <button disabled={busy || !coach} className="w-full rounded-xl bg-gradient-to-b from-signal-500 to-signal-700 px-4 py-3 text-sm font-medium text-white shadow-card disabled:opacity-60">{busy ? "Kaydediliyor…" : "Kayıt ol"}</button>
            <p className="text-xs text-ink-400">Kaydın koçunun onayından sonra aktif olur.</p>
          </form>
        )}
      </div>
    </main>
  );
}

export default function KayitPage() {
  return <Suspense fallback={null}><Form /></Suspense>;
}
