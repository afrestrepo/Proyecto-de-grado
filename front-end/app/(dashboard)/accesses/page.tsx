"use client";

import { FormEvent, useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";

type Me = { roles: string[] };
type Account = { id: string; fullName: string; username: string; roles?: string[]; hasAccess?: boolean };
type AssetItem = { id: string; _id?: string; name: string; externalId?: string };
type Access = { id: string; userId: string; assetId: string; taskId?: string; startDate: string; endDate?: string | null; reason?: string };
type AccessRequest = { id: string; requesterId: string; userId: string; assetId: string; taskId?: string; reason: string; status: string; createdAt: string; decisionNote?: string };

export default function AccessesPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [accesses, setAccesses] = useState<Access[]>([]);
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [myAssets, setMyAssets] = useState<AssetItem[]>([]);
  const [selectedUser, setSelectedUser] = useState("");
  const [selectedAsset, setSelectedAsset] = useState("");
  const [reason, setReason] = useState("");
  const [accessUserFilter, setAccessUserFilter] = useState("");
  const [accessAssetFilter, setAccessAssetFilter] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const isSecurity = !!me?.roles.includes("ADMINISTRADOR_SEGURIDAD");
  const isRisk = !!me?.roles.includes("ADMINISTRADOR_RIESGOS");
  const isResponsible = !!me?.roles.includes("USUARIO_RESPONSABLE");

  async function load() {
    const user = await apiClient<Me>("/auth/me"); setMe(user);
    if (user.roles.includes("USUARIO_RESPONSABLE")) {
      const [accessList, assetList] = await Promise.all([apiClient<Access[]>("/accesses/me"), apiClient<AssetItem[]>("/accesses/me/assets")]);
      setAccesses(accessList); setMyAssets(assetList);
    }
    if (user.roles.includes("ADMINISTRADOR_SEGURIDAD")) {
      const [a, r, ids, accountResult] = await Promise.all([
        apiClient<Access[]>("/accesses"), apiClient<AccessRequest[]>("/access-requests"),
        apiClient<AssetItem[]>("/accesses/assets/identities"), apiClient<{ data: Account[] }>("/accounts?limit=100&role=USUARIO_RESPONSABLE"),
      ]);
      setAccesses(a); setRequests(r); setAssets(ids); setAccounts(accountResult.data);
    } else if (user.roles.includes("ADMINISTRADOR_RIESGOS")) {
      setRequests(await apiClient<AccessRequest[]>("/access-requests"));
    }
  }
  useEffect(() => { load().catch((err) => setError(err.message)); }, []);

  const filteredAccesses = accesses.filter((item) =>
    (!accessUserFilter || item.userId === accessUserFilter) &&
    (!accessAssetFilter || item.assetId === accessAssetFilter)
  );

  async function requestAccess(event: FormEvent) {
    event.preventDefault(); setError(""); setMessage("");
    try { await apiClient("/access-requests", { method: "POST", body: JSON.stringify({ userId: selectedUser, assetId: selectedAsset, reason }) }); setMessage("Solicitud enviada al Administrador de seguridad."); setReason(""); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "No fue posible crear la solicitud."); }
  }
  async function grantAccess(event: FormEvent) {
    event.preventDefault(); setError(""); setMessage("");
    try { await apiClient("/accesses", { method: "POST", body: JSON.stringify({ userId: selectedUser, assetId: selectedAsset, reason }) }); setMessage("Acceso concedido."); setReason(""); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "No fue posible conceder el acceso."); }
  }
  async function decide(id: string, action: "approve" | "reject") {
    try { await apiClient(`/access-requests/${id}/${action}`, { method: "PATCH", body: JSON.stringify({}) }); setMessage(action === "approve" ? "Solicitud aprobada; se concedió el acceso." : "Solicitud rechazada."); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "No fue posible atender la solicitud."); }
  }
  async function revoke(id: string) {
    try { await apiClient(`/accesses/${id}`, { method: "DELETE" }); setMessage("Acceso retirado."); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "No fue posible retirar el acceso."); }
  }

  return <div className="flex flex-col gap-6"><header><h1 className="text-2xl font-bold">Accesos a activos</h1><p className="mt-1 text-sm text-zinc-500">Los permisos de la plataforma no se derivan de ser trabajador. El acceso a cada activo se concede explícitamente al Usuario responsable.</p></header>
    {message && <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">{message}</p>}{error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
    {isSecurity && <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="text-lg font-semibold">Conceder acceso</h2><form onSubmit={grantAccess} className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm">Usuario responsable<select required value={selectedUser} onChange={(e) => setSelectedUser(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="">Selecciona una cuenta</option>{accounts.map((u) => <option key={u.id} value={u.id}>{u.fullName} (@{u.username}){u.hasAccess ? " — ya tiene acceso" : ""}</option>)}</select></label><label className="text-sm">Activo<select required value={selectedAsset} onChange={(e) => setSelectedAsset(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="">Selecciona un activo</option>{assets.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.externalId ?? a.id.slice(0, 8)})</option>)}</select></label><label className="text-sm sm:col-span-2">Justificación<input required maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Indica la necesidad que motiva el acceso" className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label><div className="sm:col-span-2"><button className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">Conceder acceso</button></div></form></section>}
    {isRisk && <p className="rounded-lg border border-dashed border-zinc-300 p-4 text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">Para solicitar acceso, asigna la tarea al Usuario responsable desde <a href="/tasks" className="font-medium underline">Gestión de tareas</a>. La solicitud incluirá automáticamente el activo, el usuario y la tarea que la justifica; el Administrador de seguridad debe aprobarla.</p>}
    {(isSecurity || isRisk) && <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="text-lg font-semibold">Solicitudes de acceso</h2><div className="mt-3 flex flex-col gap-3">{requests.map((item) => <article key={item.id} className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-700"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">{item.status}</strong><span className="text-xs text-zinc-500">{new Date(item.createdAt).toLocaleString()}</span></div><p className="mt-2 text-sm">Activo: <code>{item.assetId}</code></p><p className="text-sm">Usuario: <code>{item.userId}</code></p>{item.taskId && <p className="text-sm">Tarea: <code>{item.taskId}</code></p>}<p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">{item.reason}</p>{isSecurity && item.status === "PENDIENTE" && <div className="mt-3 flex gap-2"><button onClick={() => decide(item.id, "approve")} className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white">Aprobar</button><button onClick={() => decide(item.id, "reject")} className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs dark:border-zinc-700">Rechazar</button></div>}</article>)}{requests.length === 0 && <p className="text-sm text-zinc-500">No hay solicitudes.</p>}</div></section>}
    {isSecurity && <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="text-lg font-semibold">Historial de accesos concedidos</h2><div className="mt-3 grid gap-2 sm:grid-cols-2"><label className="text-sm">Filtrar por usuario<select value={accessUserFilter} onChange={(e) => setAccessUserFilter(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="">Todos los usuarios</option>{accounts.map((u) => <option key={u.id} value={u.id}>{u.fullName} (@{u.username})</option>)}</select></label><label className="text-sm">Filtrar por activo<select value={accessAssetFilter} onChange={(e) => setAccessAssetFilter(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="">Todos los activos</option>{assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label></div><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead><tr className="border-b text-zinc-500"><th className="py-2">Usuario</th><th>Activo</th><th>Tarea</th><th>Inicio</th><th>Fin</th><th></th></tr></thead><tbody>{filteredAccesses.map((item) => <tr key={item.id} className="border-b border-zinc-100 dark:border-zinc-800"><td className="py-3 font-mono text-xs">{accounts.find((u) => u.id === item.userId)?.username ?? item.userId.slice(0, 8)}</td><td className="font-mono text-xs">{assets.find((a) => a.id === item.assetId)?.name ?? item.assetId.slice(0, 8)}</td><td className="font-mono text-xs">{item.taskId?.slice(0, 8) ?? "General"}</td><td>{new Date(item.startDate).toLocaleDateString()}</td><td>{item.endDate ? new Date(item.endDate).toLocaleDateString() : "Vigente"}</td><td>{!item.endDate && <button onClick={() => revoke(item.id)} className="text-red-600 underline">Retirar</button>}</td></tr>)}{filteredAccesses.length === 0 && <tr><td colSpan={6} className="py-5 text-center text-zinc-500">No hay accesos para estos filtros.</td></tr>}</tbody></table></div><button onClick={() => apiClient("/accesses/review-report").then((data) => { const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "reporte-revision-accesos.json"; a.click(); URL.revokeObjectURL(url); }).catch((e) => setError(e.message))} className="mt-3 text-sm font-medium underline">Generar reporte de revisión de accesos (JSON)</button></section>}
    {isResponsible && <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="text-lg font-semibold">Mis accesos vigentes</h2><div className="mt-3 grid gap-3 sm:grid-cols-2">{myAssets.map((asset) => <article key={asset._id ?? asset.id} className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-700"><strong>{asset.name}</strong><p className="mt-1 text-xs text-zinc-500">{asset.externalId ?? asset.id}</p><p className="mt-2 text-xs text-emerald-700">Acceso concedido</p></article>)}{myAssets.length === 0 && <p className="text-sm text-zinc-500">No tienes acceso vigente a ningún activo.</p>}</div><p className="mt-3 text-xs text-zinc-500">Los accesos no se pueden solicitar ni ampliar desde esta cuenta. Debes comunicar la necesidad al Administrador de riesgos.</p></section>}
  </div>;
}
