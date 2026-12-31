"use client";

import { useEffect, useState } from "react";
import { Settings } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function AyarlarPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/ayarlar").then((r) => r.json()).then((d) => setEmail(d.email || "")).catch(() => {});
  }, []);

  async function save() {
    setBusy(true); setMsg(""); setErr("");
    const r = await fetch("/api/ayarlar", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) setErr(d.error || "Kaydedilemedi");
    else { setEmail(d.email); setMsg("✅ E-posta adresin güncellendi."); }
  }

  return (
    <div>
      <PageHeader icon={Settings} title="Ayarlar" description="Hesap bilgilerin" />
      <Card className="max-w-xl">
        <CardHeader><CardTitle>E-posta adresi</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-ink-500">
            Haftalık analiz raporların bu adrese gönderilir. Shopier'dan kredi alırken de aynı e-postayı kullanmalısın; krediler bu adresle eşleşir.
          </p>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="adresin@gmail.com"
            className="flex h-10 w-full rounded-md border border-ink-200 bg-white px-3 text-sm"
          />
          {err && <p className="text-sm text-red-600">{err}</p>}
          {msg && <p className="text-sm text-progress-700">{msg}</p>}
          <Button onClick={save} disabled={busy || !email.trim()}>{busy ? "Kaydediliyor…" : "Kaydet"}</Button>
        </CardContent>
      </Card>
    </div>
  );
}
