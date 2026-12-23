import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { errorMessage, FormState } from "@/lib/form";
import { requireUser } from "@/lib/session";

/** Pola semua server action: cek login → kerja → pesan error, atau segarkan halaman lalu pindah. */
export async function act<T>(work: () => Promise<T>, to: string | ((result: T) => string)): Promise<FormState> {
  await requireUser();
  let result: T;
  try {
    result = await work();
  } catch (e) {
    return { error: errorMessage(e) };
  }
  revalidatePath("/", "layout");
  redirect(typeof to === "function" ? to(result) : to);
}
