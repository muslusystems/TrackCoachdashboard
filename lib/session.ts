import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "trackcoach_session";
export const SESSION_DAYS = 90;
const secret = new TextEncoder().encode(
  process.env.SESSION_SECRET || "dev-secret-change-me"
);

export type SessionPayload = {
  coachId: string;
  telegramId: string;
  name: string;
};

// Öğrenci oturumu: aynı çerez ve aynı imza anahtarı, ama rol alanı "student".
// getSession() yalnızca KOÇ oturumu döndürür; bu yüzden koç sayfaları ve API'leri
// (getSession kullanan hepsi) öğrenci oturumunu otomatik olarak reddeder.
export type StudentSessionPayload = {
  role: "student";
  studentId: string;
  coachId: string;
  telegramId: string;
  name: string;
};

async function writeToken(payload: Record<string, unknown>) {
  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret);

  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * SESSION_DAYS,
  });
}

export async function createSession(payload: SessionPayload) {
  await writeToken({ ...payload });
}

export async function createStudentSession(payload: Omit<StudentSessionPayload, "role">) {
  await writeToken({ ...payload, role: "student" });
}

async function readPayload(): Promise<Record<string, unknown> | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as Record<string, unknown>;
  } catch {
    return null;
  }
}

// Yalnızca koç oturumu. Rol alanı olmayan eski oturumlar koç sayılır.
export async function getSession(): Promise<SessionPayload | null> {
  const p = await readPayload();
  if (!p || p.role === "student") return null;
  if (typeof p.coachId !== "string" || !p.coachId) return null;
  return p as unknown as SessionPayload;
}

// Yalnızca öğrenci oturumu.
export async function getStudentSession(): Promise<StudentSessionPayload | null> {
  const p = await readPayload();
  if (!p || p.role !== "student") return null;
  if (typeof p.studentId !== "string" || !p.studentId) return null;
  return p as unknown as StudentSessionPayload;
}

export function clearSession() {
  cookies().delete(SESSION_COOKIE);
}
