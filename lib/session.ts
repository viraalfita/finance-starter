import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { one } from "@/lib/db";
import { makeToken, readToken, UMUR_DETIK } from "@/lib/token";

const COOKIE = "sid";
export function setSession(userId: number) {
  cookies().set(COOKIE, makeToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: UMUR_DETIK,
  });
}

export function clearSession() {
  cookies().delete(COOKIE);
}

type User = { id: number; name: string; email: string };

export const currentUser = cache(async (): Promise<User | null> => {
  const id = readToken(cookies().get(COOKIE)?.value);
  if (!id) return null;
  return one<User>("SELECT id, name, email FROM users WHERE id = ?", [id]);
});

export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}
