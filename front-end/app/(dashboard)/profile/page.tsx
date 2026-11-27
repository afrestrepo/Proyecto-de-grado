"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";

type User = { fullName: string; username: string; roles: string[] };
type Session = { id: string; device?: string; ipAddress?: string; createdAt: string; lastActivityAt: string; expiresAt: string };
export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [error, setError] = useState("");
  async function load() { const [u, s] = await Promise.all([apiClient<User>("/auth/me"), apiClient<Session[]>("/auth/sessions")]); setUser(u); setSessions(s); }
  useEffect(() => { load().catch((err) => setError(err.message)); }, []);
  async function close(id: string) { try { await apiClient(`/auth/sessions/${id}/close`, { method: "POST", body: JSON.stringify({}) }); await load(); } catch (err) { setError(err instanceof Error ? err.message : "No fue posible cerrar la sesión."); } }
  return <div className="flex flex-col gap-6"><header><h1 className="text-2xl font-bold">Mi cuenta</h1><p className="mt-1 text-sm text-zinc-500">Información de identidad y sesiones propias.</p></header>{user && <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"><p className="text-lg font-semibold">{user.fullName}</p><p className="text-sm text-zinc-500">@{user.username}</p><p className="mt-3 text-sm">{user.roles.join(" · ")}</p><Link href="/change-password" className="mt-4 inline-block text-sm font-medium underline">Cambiar mi contraseña</Link></section>}{error && <p className="text-sm text-red-600">{error}</p>}<section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="text-lg font-semibold">Mis sesiones</h2><div className="mt-3 flex flex-col gap-2">{sessions.map((session) => <div key={session.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 py-3 text-sm dark:border-zinc-800"><div><p className="font-medium">{session.device ?? "Dispositivo no identificado"}</p><p className="text-xs text-zinc-500">IP: {session.ipAddress ?? "No disponible"} · Última actividad: {new Date(session.lastActivityAt).toLocaleString()}</p></div><button onClick={() => close(session.id)} className="text-red-600 underline">Cerrar sesión</button></div>)}{sessions.length === 0 && <p className="text-sm text-zinc-500">No hay sesiones activas.</p>}</div></section></div>;
}
