"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";

type AuthUser = { roles: string[]; forcePasswordChange: boolean };

function destination(user: AuthUser) {
  if (user.forcePasswordChange) return "/change-password";
  if (user.roles.includes("USUARIO_RESPONSABLE")) return "/my-tasks";
  if (user.roles.includes("ADMINISTRADOR_RIESGOS")) return "/evaluation";
  if (user.roles.includes("ADMINISTRADOR_SEGURIDAD")) return "/security";
  return "/users";
}

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const result = await apiClient<{ user: AuthUser }>("/auth/login", {
        method: "POST", body: JSON.stringify({ username, password }),
      });
      router.replace(destination(result.user));
      router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible iniciar sesión."); }
    finally { setLoading(false); }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="text-center">
        <span className="text-4xl">🔒</span>
        <h1 className="mt-3 text-2xl font-bold">Iniciar sesión</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Accede al evaluador de riesgos de tu organización.</p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="username" className="mb-1 block text-sm font-medium">Nombre de usuario</label>
          <input id="username" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} className="w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700" />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium">Contraseña</label>
          <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700" />
        </div>
        {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
        <button disabled={loading} className="mt-2 w-full rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900">{loading ? "Ingresando…" : "Ingresar"}</button>
      </form>
      <p className="text-center text-sm text-zinc-500 dark:text-zinc-400">¿Tu empresa aún no está registrada? <Link href="/register" className="font-medium text-zinc-900 hover:underline dark:text-zinc-100">Registrar empresa</Link></p>
    </div>
  );
}
