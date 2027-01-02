"use client";

import { useState } from "react";
import Link from "next/link";

const inp = "flex h-11 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-signal-400";

export default function KocKayitPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const r = await fetch("/api/koc-kayit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, email, password }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) setDone(true); else setErr(d.error || "Başvuru gönderilemedi");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-night-900 via-night-800 to-signal-800 px-4 py-8">
      <div className="w-full max-w-sm rounded-card bg-white p-8 shadow-pop">
        <h1 className="text-center font-display text-2xl font-semibold text-ink-900">Koç başvurusu</h1>
        {done ? (
          <div className="mt-4 space-y-3 text-center text-sm text-ink-600">
            <p className="text-lg">✅</p>
            <p>Başvurun alındı. Yönetici onayladığında e-postana haber gelecek ve e-postanla giriş yapabileceksin.</p>
            <Link href="/login" className="inline-block text-signal-700 underline">Giriş sayfası</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <p className="text-center text-sm text-ink-400">Başvurun yönetici onayından sonra aktif olur.</p>
            <input className={inp} placeholder="Ad soyad" value={name} onChange={(e) => setName(e.target.value)} required minLength={3} autoComplete="name" />
            <input className={inp} type="email" placeholder="E-posta" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            <input className={inp} type="password" placeholder="Şifre (en az 8 karakter)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
            {err && <p className="text-sm text-red-600">{err}</p>}
            <button disabled={busy} className="w-full rounded-xl bg-gradient-to-b from-signal-500 to-signal-700 px-4 py-3 text-sm font-medium text-white shadow-card disabled:opacity-60">{busy ? "Gönderiliyor…" : "Başvur"}</button>
            <Link href="/login" className="block text-center text-xs text-signal-700 underline">Girişe dön</Link>
          </form>
        )}
      </div>
    </main>
  );
}
