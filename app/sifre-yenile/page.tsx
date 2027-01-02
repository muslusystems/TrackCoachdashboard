"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

const inp = "flex h-11 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-signal-400";

function Form() {
  const t = useSearchParams().get("t") || "";
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [role, setRole] = useState("student");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const r = await fetch("/api/sifre/yenile", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: t, password }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) { setRole(d.role || "student"); setDone(true); } else setErr(d.error || "Şifre değiştirilemedi");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-night-900 via-night-800 to-signal-800 px-4 py-8">
      <div className="w-full max-w-sm rounded-card bg-white p-8 shadow-pop">
        <h1 className="text-center font-display text-2xl font-semibold text-ink-900">Yeni şifre belirle</h1>
        {done ? (
          <div className="mt-4 space-y-3 text-center text-sm text-ink-600">
            <p className="text-lg">✅</p>
            <p>{role === "coach" ? "Şifren kaydedildi. Artık e-postan ve şifrenle giriş yapabilirsin." : "Şifren değişti. Ödevlerin ve sonuçların olduğu gibi duruyor."}</p>
            <Link href={role === "coach" ? "/login" : "/login?rol=ogrenci"} className="inline-block text-signal-700 underline">Giriş yap</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <input className={inp} type="password" placeholder="Yeni şifre (en az 8 karakter)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
            {err && <p className="text-sm text-red-600">{err}</p>}
            <button disabled={busy} className="w-full rounded-xl bg-gradient-to-b from-signal-500 to-signal-700 px-4 py-3 text-sm font-medium text-white shadow-card disabled:opacity-60">{busy ? "Kaydediliyor…" : "Şifreyi kaydet"}</button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function Page() {
  return <Suspense fallback={null}><Form /></Suspense>;
}
