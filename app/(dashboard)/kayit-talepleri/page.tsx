"use client";

import { useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Item = { id: string; name_surname: string; email: string; created_at: string };
type ClassOption = { id: string; class_name: string };

export default function KayitTalepleriPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [cls, setCls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    const [a, c] = await Promise.all([fetch("/api/kayit-talepleri", { cache: "no-store" }), fetch("/api/siniflar")]);
    const aj = await a.json().catch(() => ({}));
    const cj = await c.json().catch(() => ({}));
    if (a.ok) setItems(aj.items || []);
    setClasses(cj.classes || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function act(id: string, action: "onayla" | "reddet") {
    if (action === "reddet" && !confirm("Bu kayıt reddedilecek ve silinecek. Emin misin?")) return;
    setBusy(id); setErr("");
    const r = await fetch(`/api/kayit-talepleri/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, classId: cls[id] || undefined }) });
    const d = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok) setErr(d.error || "İşlem başarısız");
    await load();
  }

  return (
    <div>
      <PageHeader icon={UserPlus} title="Kayıt talepleri" description="Kayıt linkinden gelen öğrenciler onayını bekliyor. Onaylamadıkça giriş yapamazlar." />
      {err && <p className="mb-3 text-sm text-red-600">{err}</p>}
      {loading ? <p className="text-sm text-ink-400">Yükleniyor…</p> : !items.length ? (
        <p className="text-sm text-ink-400">Onay bekleyen kayıt yok.</p>
      ) : (
        <div className="space-y-3">
          {items.map((it) => (
            <Card key={it.id}>
              <CardContent className="flex flex-wrap items-center gap-3 pt-6">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-medium text-ink-900">{it.name_surname}</p>
                  <p className="text-sm text-ink-500">{it.email}</p>
                  <p className="text-xs text-ink-400">{new Date(it.created_at).toLocaleString("tr-TR")}</p>
                </div>
                <select className="h-10 rounded-md border border-ink-200 bg-white px-2 text-sm" value={cls[it.id] || ""} onChange={(e) => setCls({ ...cls, [it.id]: e.target.value })}>
                  <option value="">Sınıf (isteğe bağlı)</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.class_name}</option>)}
                </select>
                <Button disabled={busy === it.id} onClick={() => act(it.id, "onayla")}>Onayla</Button>
                <Button variant="secondary" disabled={busy === it.id} onClick={() => act(it.id, "reddet")}>Reddet</Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
