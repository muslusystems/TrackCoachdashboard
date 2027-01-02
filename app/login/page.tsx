"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const NONCE_KEY = "trackcoach_login_nonce";

function saveNonce(n: string | null) {
  try {
    if (n) localStorage.setItem(NONCE_KEY, n);
    else localStorage.removeItem(NONCE_KEY);
  } catch {}
}
function loadNonce(): string | null {
  try {
    return localStorage.getItem(NONCE_KEY);
  } catch {
    return null;
  }
}

type LoginState = "idle" | "waiting" | "expired" | "error";
type Role = "coach" | "student";
const ROLE_KEY = "trackcoach_login_role";
function loadRole(): Role {
  try {
    return localStorage.getItem(ROLE_KEY) === "student" ? "student" : "coach";
  } catch {
    return "coach";
  }
}

function EmailLogin({ role }: { role: Role }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [forgot, setForgot] = useState(false);
  const [sent, setSent] = useState(false);
  const inp = "flex h-11 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-signal-400";

  async function requestReset(koc = false) {
    if (!email.trim()) return setErr("Önce e-postanı yaz.");
    setBusy(true); setErr("");
    await fetch("/api/sifre/istek", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, koc, role }) }).catch(() => {});
    setBusy(false); setSent(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (forgot) return requestReset(false);
    setBusy(true); setErr("");
    const r = await fetch(role === "coach" ? "/api/auth/koc-giris" : "/api/auth/ogrenci-giris", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      try { localStorage.setItem(ROLE_KEY, role); } catch {}
      router.push(role === "coach" ? "/ogrenciler" : "/ogrenci");
      return;
    }
    setBusy(false);
    setErr(d.error || "Giriş yapılamadı");
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-3 border-t border-ink-100 pt-5 text-left">
      <p className="text-center text-sm text-ink-400">ya da e-posta ve şifrenle giriş yap</p>
      <input className={inp} type="email" placeholder="E-posta" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
      {!forgot && <input className={inp} type="password" placeholder="Şifre" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />}
      {err && <p className="text-sm text-red-600">{err}</p>}
      {sent && (
        <p className="text-sm text-progress-700">
          Bu e-posta kayıtlıysa şifre sıfırlama bağlantısı gönderildi (spam klasörüne de bak). Gelmezse{" "}
          <button type="button" className="underline" onClick={() => requestReset(true)}>koçuma bildir</button>.
        </p>
      )}
      <button disabled={busy} className="w-full rounded-xl border border-ink-200 bg-white px-4 py-3 text-sm font-medium text-ink-900 hover:bg-ink-50 disabled:opacity-60">{busy ? "Bekle…" : forgot ? "Şifre sıfırlama bağlantısı gönder" : "E-posta ile giriş yap"}</button>
      <button type="button" onClick={() => { setForgot(!forgot); setErr(""); setSent(false); }} className="block w-full text-center text-xs text-signal-700 underline">{forgot ? "Girişe dön" : "Şifremi unuttum"}</button>
    </form>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [state, setState] = useState<LoginState>("idle");
  const [deepLink, setDeepLink] = useState<string | null>(null);
  const [role, setRole] = useState<Role>("coach");
  const [fixedRole, setFixedRole] = useState(false);
  const nonceRef = useRef<string | null>(null);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  function stopPolling() {
    if (pollTimer.current) clearInterval(pollTimer.current);
  }

  async function startLogin() {
    setState("waiting");
    const res = await fetch("/api/auth/telegram/start", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (!res.ok) {
      setState("error");
      return;
    }
    const data = await res.json();
    nonceRef.current = data.nonce;
    setDeepLink(data.deepLink);

    if (/Mobi|Android/i.test(navigator.userAgent)) {
      window.location.href = data.deepLink;
    }

    saveNonce(data.nonce);
    try {
      localStorage.setItem(ROLE_KEY, role);
    } catch {}
    startPolling();
  }

  async function checkOnce() {
    if (!nonceRef.current) return;
    try {
      const pollRes = await fetch(`/api/auth/telegram/poll?nonce=${nonceRef.current}`);
      const pollData = await pollRes.json();
      if (pollData.status === "confirmed") {
        stopPolling();
        saveNonce(null);
        router.push(pollData.role === "student" ? "/ogrenci" : "/ogrenciler");
      } else if (pollData.status === "expired" || pollData.status === "not_found") {
        stopPolling();
        saveNonce(null);
        setState("expired");
      }
    } catch {
      // ağ geçici olarak yoksa bir sonraki denemede tekrar bakılır
    }
  }

  function startPolling() {
    stopPolling();
    pollTimer.current = setInterval(checkOnce, 2000);
  }

  // Telegram'a gidip dönünce sayfa yeniden yüklenmiş ya da arka planda dondurulmuş olabilir:
  // bekleyen girişi hatırla ve uygulama öne gelir gelmez hemen kontrol et.
  useEffect(() => {
    // Öğrenci bağlantısından geldiyse (?rol=ogrenci) seçim sorulmaz; aksi halde son kullanılan rol hatırlanır.
    let fromLink = false;
    try {
      fromLink = new URLSearchParams(window.location.search).get("rol") === "ogrenci";
    } catch {}
    if (fromLink) {
      setRole("student");
      setFixedRole(true);
      try { localStorage.setItem(ROLE_KEY, "student"); } catch {}
    } else {
      setRole(loadRole());
    }
    const saved = loadNonce();
    if (saved) {
      setRole(loadRole());
      nonceRef.current = saved;
      setState("waiting");
      checkOnce().then(() => {
        if (nonceRef.current) startPolling();
      });
    }
    const onVisible = () => {
      if (document.visibilityState === "visible" && nonceRef.current) {
        checkOnce();
        startPolling();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
      window.removeEventListener("focus", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const qrSrc = deepLink
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
        deepLink
      )}`
    : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-night-900 via-night-800 to-signal-800 px-4">
      <div className="w-full max-w-sm rounded-card bg-white p-8 text-center shadow-pop">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-signal-400 to-signal-700 font-display text-xl font-semibold text-white shadow-card">T</span>
        <h1 className="font-display text-2xl font-semibold text-ink-900">
          TrackCoach
        </h1>
        <p className="mt-2 text-sm text-ink-400">
          {role === "student"
            ? "Ödevlerine ulaşmak için giriş yap."
            : "Koç panelinize Telegram ya da e-posta ve şifrenizle giriş yapın."}
        </p>

        {state === "idle" && fixedRole && (
          <p className="mt-3 text-xs text-ink-400">
            Koç musun?{" "}
            <a href="/login" className="text-signal-700 underline" onClick={() => { try { localStorage.setItem(ROLE_KEY, "coach"); } catch {} }}>
              Koç girişi
            </a>
          </p>
        )}

        {state === "idle" && !fixedRole && (
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-ink-50 p-1 text-sm" role="group" aria-label="Giriş türü">
            {(
              [
                ["coach", "Koç"],
                ["student", "Öğrenci"],
              ] as [Role, string][]
            ).map(([r, label]) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                aria-pressed={role === r}
                className={
                  "rounded-lg px-3 py-2 font-medium transition-colors " +
                  (role === r ? "bg-white text-ink-900 shadow-card" : "text-ink-400 hover:text-ink-600")
                }
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {state === "idle" && (
          <button
            onClick={startLogin}
            className="mt-6 w-full rounded-xl bg-gradient-to-b from-signal-500 to-signal-700 px-4 py-3 text-sm font-medium text-white shadow-card hover:from-signal-600 hover:to-signal-800"
          >
            Telegram ile Giriş Yap
          </button>
        )}

        {state === "idle" && <EmailLogin key={role} role={role} />}
        {state === "idle" && role === "coach" && (
          <p className="mt-4 text-xs text-ink-400">
            Koç hesabın yok mu?{" "}
            <a href="/koc-kayit" className="text-signal-700 underline">Koç olarak başvur</a>
          </p>
        )}

        {state === "waiting" && deepLink && (
          <div className="mt-6">
            <p className="mb-3 text-sm text-ink-600">
              Telegram uygulamasında devam etmek için butona dokunun.
            </p>
            <a
              href={deepLink}
              className="block w-full rounded-xl bg-gradient-to-b from-signal-500 to-signal-700 px-4 py-3 text-sm font-medium text-white shadow-card hover:from-signal-600 hover:to-signal-800"
            >
              Telegram&apos;ı Aç
            </a>
            {qrSrc && (
              <div className="mt-5">
                <p className="mb-2 text-xs text-ink-400">
                  Ya da telefonunla QR kodu okut
                </p>
                <img
                  src={qrSrc}
                  alt="Telegram giriş QR kodu"
                  className="mx-auto rounded-md border border-ink-100"
                  width={180}
                  height={180}
                />
              </div>
            )}
            <p className="mt-4 text-xs text-ink-400">
              Onay bekleniyor… Telegram&apos;da botun gönderdiği mesajı
              gördükten sonra bu sayfa otomatik ilerleyecek.
            </p>
          </div>
        )}

        {state === "expired" && (
          <div className="mt-6">
            <p className="text-sm text-pending-700">
              Giriş süresi doldu ya da bu Telegram hesabı kayıtlı değil.
            </p>
            <button
              onClick={startLogin}
              className="mt-4 w-full rounded-xl bg-gradient-to-b from-signal-500 to-signal-700 px-4 py-3 text-sm font-medium text-white shadow-card hover:from-signal-600 hover:to-signal-800"
            >
              Tekrar dene
            </button>
          </div>
        )}

        {state === "error" && (
          <p className="mt-6 text-sm text-pending-700">
            Bir şeyler ters gitti, sayfayı yenileyip tekrar dene.
          </p>
        )}

        <p className="mt-6 text-xs text-ink-400">
          {role === "student"
            ? "Giriş için koçunun gönderdiği davet linkiyle kayıt olman gerekir (Telegram botu ya da uygulama kayıt linki)."
            : "Sisteme kayıtlı olmayan bir Telegram hesabıyla giriş yapamazsınız — önce admin bot üzerinden kayıt olun."}
        </p>
      </div>
    </main>
  );
}
