import Link from "next/link";

// Test sonucu: doğru/yanlış/boş kutuları ve altında değerlendirme bağlantısı.
export default function ResultView(p: { id: string; title: string; correct: number; wrong: number; blank: number }) {
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-semibold text-ink-900">{p.title}</h1>
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-lg border border-ink-100 bg-white p-4"><p className="text-2xl font-semibold text-green-600">{p.correct}</p><p className="text-xs text-ink-400">Doğru</p></div>
        <div className="rounded-lg border border-ink-100 bg-white p-4"><p className="text-2xl font-semibold text-red-600">{p.wrong}</p><p className="text-xs text-ink-400">Yanlış</p></div>
        <div className="rounded-lg border border-ink-100 bg-white p-4"><p className="text-2xl font-semibold text-ink-600">{p.blank}</p><p className="text-xs text-ink-400">Boş</p></div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/ogrenci/teslimler?ac=${p.id}`} className="rounded-md bg-signal-500 px-4 py-2 text-sm font-semibold text-white hover:bg-signal-600">
          Değerlendirme sonucunu gör
        </Link>
        <Link href="/ogrenci" className="text-sm text-signal-600 underline">Ana sayfaya dön</Link>
      </div>
    </div>
  );
}
