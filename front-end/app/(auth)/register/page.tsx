"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";

export default function RegistroPage() {
  const router = useRouter();
  const [companyName, setCompanyName] = useState("");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      await apiClient("/auth/register", { method: "POST", body: JSON.stringify({ companyName, fullName, username, password, acceptedDataProcessing: accepted }) });
      router.replace("/login?registered=1");
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible registrar la empresa."); }
    finally { setLoading(false); }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="text-center"><span className="text-4xl">📝</span><h1 className="mt-3 text-2xl font-bold">Registro de empresa</h1><p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">La primera cuenta recibirá los tres roles administrativos.</p></div>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div><label htmlFor="company" className="mb-1 block text-sm font-medium">Nombre de la empresa</label><input id="company" required maxLength={120} value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700" /></div>
        <div><label htmlFor="name" className="mb-1 block text-sm font-medium">Nombre completo</label><input id="name" required maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700" /></div>
        <div><label htmlFor="username" className="mb-1 block text-sm font-medium">Nombre de usuario</label><input id="username" required minLength={3} maxLength={40} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" className="w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700" /></div>
        <div><label htmlFor="password" className="mb-1 block text-sm font-medium">Contraseña</label><input id="password" type="password" required minLength={12} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" className="w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700" /><p className="mt-1 text-xs text-zinc-500">Mínimo 12 caracteres.</p></div>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1" /><span>Acepto la política de tratamiento de datos personales de la empresa.</span></label>
        {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
        <button disabled={loading} className="w-full rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900">{loading ? "Registrando…" : "Registrar empresa"}</button>
      </form>
      <p className="text-center text-sm text-zinc-500 dark:text-zinc-400">¿Ya tienes cuenta? <Link href="/login" className="font-medium hover:underline">Inicia sesión</Link></p>
    </div>
  );
}
