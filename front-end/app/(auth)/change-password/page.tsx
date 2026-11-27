"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setLoading(true);
    try { await apiClient("/auth/password/change", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) }); router.replace("/"); router.refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "No fue posible cambiar la contraseña."); }
    finally { setLoading(false); }
  }
  return <div className="flex flex-col gap-5"><div><h1 className="text-2xl font-bold">Cambiar contraseña</h1><p className="mt-1 text-sm text-zinc-500">Debes reemplazar la contraseña temporal antes de continuar. La nueva contraseña debe tener al menos 12 caracteres.</p></div><form onSubmit={submit} className="flex flex-col gap-4"><label className="text-sm">Contraseña actual<input type="password" required autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label><label className="text-sm">Nueva contraseña<input type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={newPassword} onChange={(e) => setNew(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>{error && <p className="text-sm text-red-600">{error}</p>}<button disabled={loading} className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900">{loading ? "Guardando…" : "Guardar contraseña"}</button></form></div>;
}
