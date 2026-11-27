"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { apiClient } from "@/lib/api-client";

type Role = "ADMINISTRADOR_CONFIGURACION" | "ADMINISTRADOR_SEGURIDAD" | "ADMINISTRADOR_RIESGOS" | "USUARIO_RESPONSABLE";
type User = { id: string; fullName: string; username: string; roles: Role[]; active: boolean; forcePasswordChange: boolean; lockedUntil?: string | null };
type Me = { roles: Role[] };
type PageResult = { data: User[]; total: number; page: number; totalPages: number };

const ROLE_LABEL: Record<Role, string> = {
  ADMINISTRADOR_CONFIGURACION: "Administrador de configuración",
  ADMINISTRADOR_SEGURIDAD: "Administrador de seguridad",
  ADMINISTRADOR_RIESGOS: "Administrador de riesgos",
  USUARIO_RESPONSABLE: "Usuario responsable",
};

export default function UsuariosPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [active, setActive] = useState("true");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [newRole, setNewRole] = useState<Role>("ADMINISTRADOR_RIESGOS");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const canCreateAdmin = !!me?.roles.includes("ADMINISTRADOR_CONFIGURACION");
  const canCreateResponsible = !!me?.roles.includes("ADMINISTRADOR_SEGURIDAD");
  const roleOptions = useMemo(() => [
    ...(canCreateAdmin ? ["ADMINISTRADOR_SEGURIDAD", "ADMINISTRADOR_RIESGOS"] as Role[] : []),
    ...(canCreateResponsible ? ["USUARIO_RESPONSABLE"] as Role[] : []),
  ], [canCreateAdmin, canCreateResponsible]);

  const loadUsers = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: "20" });
    if (search.trim()) params.set("name", search.trim());
    if (role) params.set("role", role);
    if (active !== "all") params.set("active", active);
    const result = await apiClient<PageResult>(`/accounts?${params.toString()}`);
    setUsers(result.data);
    setTotal(result.total);
    setTotalPages(Math.max(1, result.totalPages));
  }, [search, role, active, page]);

  useEffect(() => {
    apiClient<Me>("/auth/me").then((user) => { setMe(user); }).catch((err) => setError(err.message));
  }, []);
  useEffect(() => { if (me) loadUsers().catch((err) => setError(err.message)); }, [me, loadUsers]);
  useEffect(() => { if (roleOptions.length && !roleOptions.includes(newRole)) setNewRole(roleOptions[0]); }, [roleOptions, newRole]);

  async function createAccount(event: FormEvent) {
    event.preventDefault(); setError(""); setMessage(""); setTemporaryPassword(""); setLoading(true);
    try {
      const endpoint = newRole === "USUARIO_RESPONSABLE" ? "/accounts/responsibles" : "/accounts/admins";
      const payload = await apiClient<{ user: User; temporaryPassword: string }>(endpoint, {
        method: "POST", body: JSON.stringify({ fullName, username, ...(newRole !== "USUARIO_RESPONSABLE" ? { role: newRole } : {}) }),
      });
      setTemporaryPassword(payload.temporaryPassword);
      setMessage(`Cuenta ${payload.user.username} creada. La contraseña temporal solo se muestra en esta respuesta.`);
      setFullName(""); setUsername(""); await loadUsers();
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible crear la cuenta."); }
    finally { setLoading(false); }
  }

  async function accountAction(user: User, action: "deactivate" | "reactivate" | "reset-password" | "unlock") {
    setError(""); setMessage(""); setTemporaryPassword("");
    try {
      const result = await apiClient<{ temporaryPassword?: string }>(`/accounts/${user.id}/${action}`, { method: "POST", body: JSON.stringify({}) });
      if (result.temporaryPassword) setTemporaryPassword(result.temporaryPassword);
      setMessage(action === "deactivate" ? "Cuenta desactivada; se cerraron sus sesiones, accesos y tareas pendientes." : action === "reactivate" ? "Cuenta reactivada con contraseña temporal nueva; no recuperó accesos ni tareas." : action === "unlock" ? "Cuenta desbloqueada." : "Se generó una contraseña temporal nueva.");
      await loadUsers();
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible completar la operación."); }
  }

  async function editName(user: User) {
    const value = window.prompt("Nuevo nombre completo", user.fullName);
    if (!value?.trim()) return;
    try { await apiClient(`/accounts/${user.id}`, { method: "PATCH", body: JSON.stringify({ fullName: value.trim() }) }); await loadUsers(); }
    catch (err) { setError(err instanceof Error ? err.message : "No fue posible editar la cuenta."); }
  }

  return (
    <div className="flex flex-col gap-6">
      <header><h1 className="text-2xl font-bold">Gestión de cuentas</h1><p className="mt-1 text-sm text-zinc-500">Las cuentas son independientes de los trabajadores registrados en el inventario. Cada cuenta recibe únicamente el rol permitido para quien la crea.</p></header>
      {roleOptions.length > 0 && <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="text-lg font-semibold">Crear cuenta</h2><form onSubmit={createAccount} className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm">Nombre completo<input required maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label><label className="text-sm">Nombre de usuario<input required minLength={3} maxLength={40} value={username} onChange={(e) => setUsername(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label><label className="text-sm">Rol<select value={newRole} onChange={(e) => setNewRole(e.target.value as Role)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700">{roleOptions.map((item) => <option key={item} value={item}>{ROLE_LABEL[item]}</option>)}</select></label><div className="flex items-end"><button disabled={loading} className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900">{loading ? "Creando…" : "Crear cuenta"}</button></div></form><p className="mt-2 text-xs text-zinc-500">El sistema genera una contraseña temporal. Debe cambiarse en el primer ingreso.</p></section>}
      {message && <div className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">{message}{temporaryPassword && <div className="mt-2 flex flex-wrap items-center gap-2"><code className="rounded bg-white px-2 py-1 font-mono text-base text-zinc-900">{temporaryPassword}</code><button onClick={() => navigator.clipboard.writeText(temporaryPassword)} className="underline">Copiar</button></div>}</div>}
      {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
      <section className="flex flex-col gap-3"><div><h2 className="text-lg font-semibold">Cuentas registradas</h2><p className="text-sm text-zinc-500">{total} cuentas encontradas. Página {page} de {totalPages}.</p></div><div className="grid gap-2 sm:grid-cols-3"><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Buscar por nombre o usuario" className="rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700" /><select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className="rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"><option value="">Todos los roles</option>{Object.entries(ROLE_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><select value={active} onChange={(e) => { setActive(e.target.value); setPage(1); }} className="rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"><option value="true">Activas</option><option value="false">Desactivadas</option><option value="all">Todos los estados</option></select></div>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-zinc-50 dark:bg-zinc-900"><tr><th className="px-4 py-3">Persona</th><th className="px-4 py-3">Usuario</th><th className="px-4 py-3">Rol</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Acciones</th></tr></thead><tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">{users.map((user) => <tr key={user.id}><td className="px-4 py-3 font-medium">{user.fullName}</td><td className="px-4 py-3">{user.username}</td><td className="px-4 py-3">{user.roles.map((item) => ROLE_LABEL[item]).join(", ")}</td><td className="px-4 py-3">{user.active ? "Activa" : "Desactivada"}{user.forcePasswordChange && <span className="ml-2 text-xs text-amber-600">Cambio pendiente</span>}{user.lockedUntil && <span className="ml-2 text-xs text-red-600">Bloqueada</span>}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-2"><button onClick={() => editName(user)} className="underline">Editar</button><button onClick={() => accountAction(user, "reset-password")} className="underline">Restablecer clave</button>{user.lockedUntil && <button onClick={() => accountAction(user, "unlock")} className="underline">Desbloquear</button>}{user.active ? <button onClick={() => accountAction(user, "deactivate")} className="text-red-600 underline">Desactivar</button> : <button onClick={() => accountAction(user, "reactivate")} className="text-emerald-700 underline">Reactivar</button>}</div></td></tr>)}{users.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-zinc-500">No se encontraron cuentas.</td></tr>}</tbody></table></div>
        <div className="mt-3 flex items-center justify-between">
          <button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-40 dark:border-zinc-700">Anterior</button>
          <span className="text-xs text-zinc-500">Mostrando {users.length} de {total}</span>
          <button disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-40 dark:border-zinc-700">Siguiente</button>
        </div>
      </section>
    </div>
  );
}
