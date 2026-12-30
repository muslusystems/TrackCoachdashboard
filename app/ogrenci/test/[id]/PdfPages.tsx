"use client";
import { useEffect, useRef, useState } from "react";

const VER = "3.11.174";

// PDF'i sayfa içinde sayfa sayfa çizer (telefonlarda iframe PDF göstermez).
export default function PdfPages({ src, downloadHref }: { src: string; downloadHref: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const docRef = useRef<any>(null);
  const canv = useRef<(HTMLCanvasElement | null)[]>([]);

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const pdfjs: any = await import("pdfjs-dist/legacy/build/pdf");
        pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${VER}/pdf.worker.min.js`;
        const doc = await pdfjs.getDocument({ url: src, withCredentials: true }).promise;
        if (dead) return;
        docRef.current = doc;
        setPages(doc.numPages);
        setState("ok");
      } catch {
        if (!dead) setState("error");
      }
    })();
    return () => { dead = true; };
  }, [src]);

  useEffect(() => {
    const doc = docRef.current;
    if (!doc || !pages || !box.current) return;
    let dead = false;
    const width = box.current.clientWidth - 8;
    (async () => {
      for (let i = 1; i <= pages; i++) {
        if (dead) return;
        const page = await doc.getPage(i);
        const base = page.getViewport({ scale: 1 });
        const scale = (width / base.width) * zoom;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const vp = page.getViewport({ scale: scale * dpr });
        const c = canv.current[i - 1];
        if (!c) continue;
        c.width = vp.width;
        c.height = vp.height;
        c.style.width = `${vp.width / dpr}px`;
        c.style.height = `${vp.height / dpr}px`;
        await page.render({ canvasContext: c.getContext("2d")!, viewport: vp }).promise;
      }
    })().catch(() => {});
    return () => { dead = true; };
  }, [pages, zoom]);

  return (
    <div className="flex h-full min-h-0 flex-col rounded-lg border border-ink-100 bg-ink-50">
      <div className="flex items-center justify-between gap-2 border-b border-ink-100 bg-white px-2 py-1.5 text-xs">
        <span className="text-ink-600">{pages ? `${pages} sayfa` : "Soru PDF'i"}</span>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.25).toFixed(2)))} className="h-7 w-7 rounded border border-ink-200 text-base">−</button>
          <span className="w-10 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} className="h-7 w-7 rounded border border-ink-200 text-base">+</button>
          <a href={downloadHref} className="ml-1 rounded border border-ink-200 px-2 py-1">İndir</a>
        </div>
      </div>
      <div ref={box} className="min-h-0 flex-1 overflow-auto p-1">
        {state === "loading" && <p className="p-4 text-center text-sm text-ink-400">PDF yükleniyor…</p>}
        {state === "error" && (
          <p className="p-4 text-center text-sm text-ink-600">
            PDF gösterilemedi. <a className="text-signal-700 underline" href={downloadHref}>İndirip</a> başka uygulamada açabilirsin.
          </p>
        )}
        {Array.from({ length: pages }, (_, i) => (
          <canvas key={i} ref={(el) => { canv.current[i] = el; }} className="mx-auto mb-2 block bg-white shadow" />
        ))}
      </div>
    </div>
  );
}
