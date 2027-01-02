"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Item = { id: string; name_surname: string; email: string; created_at: string };
type Reset = { id: string; name_surname: string; email: string; reset_requested_at: string };
type ClassOption = { id: string; class_name: string };

export default function KayitTalepleriPage() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [resets, setResets] = useState<Reset[]>([]);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [cls, setCls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    const [a, c] = await Promise.all([fetch("/api/kayit-talepleri", { cache: "no-store" }), fetch("/api/siniflar")]);
    const aj = await a.json().catch(() => ({}));
    const cj = await c.json().catch(() => ({}));
    if (a.ok) { setItems(aj.items || []); setResets(aj.resets || []); }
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
    router.refresh();
  }

  async function resetAct(id: string, action: "olustur" | "yoksay") {
    setBusy(id); setErr("");
    const r = await fetch(`/api/sifre-sifirla/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
    const d = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok) return setErr(d.error || "İşlem başarısız");
    if (d.link) setLinks((l) => ({ ...l, [id]: d.link }));
    await load();
    router.refresh();
  }

  return (
    <div>
      <PageHeader icon={UserPlus} title="Kayıt talepleri" description="Kayıt linkinden gelen öğrenciler ve e-postası ulaşmayan şifre sıfırlama istekleri. Onaylamadıkça yeni kayıtlar giriş yapamaz." />
      {err && <p className="mb-3 text-sm text-red-600">{err}</p>}
      {(resets.length > 0 || Object.keys(links).length > 0) && (
        <div className="mb-6 space-y-3">
          <h2 className="font-display text-lg font-semibold text-ink-900">Şifre sıfırlama istekleri</h2>
          {resets.map((r) => (
            <Card key={r.id}>
              <CardContent className="flex flex-wrap items-center gap-3 pt-6">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-medium text-ink-900">{r.name_surname}</p>
                  <p className="text-sm text-ink-500">{r.email}</p>
                </div>
                <Button disabled={busy === r.id} onClick={() => resetAct(r.id, "olustur")}>Sıfırlama bağlantısı oluştur</Button>
                <Button variant="secondary" disabled={busy === r.id} onClick={() => resetAct(r.id, "yoksay")}>Yoksay</Button>
              </CardContent>
            </Card>
          ))}
          {Object.entries(links).map(([id, link]) => (
            <Card key={id}>
              <CardContent className="space-y-2 pt-6 text-sm">
                <p className="font-medium text-ink-900">Bağlantı hazır (48 saat geçerli, tek kullanımlık)</p>
                <p className="break-all rounded-md border border-ink-200 bg-ink-50 p-3 text-xs">{link}</p>
                <Button variant="secondary" onClick={() => navigator.clipboard?.writeText(link)}>Kopyala</Button>
                <p className="text-xs text-ink-400">Bağlantıyı öğrenciye sen gönder. Ödevleri ve sonuçları aynen kalır.</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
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
