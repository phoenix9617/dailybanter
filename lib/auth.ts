import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const secret = new TextEncoder().encode(
  process.env.JWT_SECRET || "dailybanter_fallback_secret_key_2026"
);

export interface SessionUser {
  id: string;
  username: string;
}

export async function createSession(user: SessionUser) {
  const token = await new SignJWT({ id: user.id, username: user.username })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("30d")
    .sign(secret);

  const cookieStore = await cookies();
  cookieStore.set("db_session", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete("db_session");
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("db_session")?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secret);
    if (typeof payload.id === "string" && typeof payload.username === "string") {
      return { id: payload.id, username: payload.username };
    }
    return null;
  } catch {
    return null;
  }
}
