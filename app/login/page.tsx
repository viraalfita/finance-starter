import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions/auth";
import ActionForm from "@/components/ActionForm";
import SubmitButton from "@/components/SubmitButton";
import { APP_NAME } from "@/lib/app";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await currentUser()) redirect("/dashboard");
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="card w-full max-w-sm">
        <h1 className="text-xl font-bold text-slate-900">{APP_NAME}</h1>
        <p className="mb-5 text-sm text-slate-500">Masuk ke pembukuan</p>
        <ActionForm action={loginAction} className="space-y-4">
          <div>
            <label className="label">Email</label>
            <input name="email" type="email" required className="input" autoFocus />
          </div>
          <div>
            <label className="label">Password</label>
            <input name="password" type="password" required className="input" />
          </div>
          <SubmitButton className="btn w-full">Masuk</SubmitButton>
        </ActionForm>
      </div>
    </div>
  );
}
