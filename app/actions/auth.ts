"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { one } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { clearSession, setSession } from "@/lib/session";

export async function loginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const u = await one<{ id: number; password_hash: string }>(
    "SELECT id, password_hash FROM users WHERE email = ?",
    [email],
  );
  if (!u || !(await bcrypt.compare(password, u.password_hash))) return { error: "Email atau password salah" };
  setSession(u.id);
  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  clearSession();
  redirect("/login");
}
