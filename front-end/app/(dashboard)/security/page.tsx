"use client";

import { FormEvent, useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";

type User = { id: string; roles: string[] };
type Account = { id: string; username: string; fullName: string; roles: string[]; active: boolean };
type Policy = { minimumPasswordLength: number; maximumFailedAttempts: number; lockDurationMinutes: number; inactivityMinutes: number; temporaryPasswordValidityHours: number };
type Session = { id: string; userId: string; username?: string; fullName?: string; device?: string; ipAddress?: string; createdAt: string; lastActivityAt: string; expiresAt: string };
type AuditEvent = { id: string; actorId?: string; actorUsername?: string; eventType: string; targetType: string; targetId?: string; ipAddress?: string; beforeValue?: string; afterValue?: string; occurredAt: string };
type AuditResult = { data: AuditEvent[]; page: number; limit: number; total: number; totalPages: number };

export default function SecurityPage() {
  const [me, setMe] = useState<User | null>(null);
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [actorId, setActorId] = useState("");
  const [eventType, setEventType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [auditPage, setAuditPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const isSecurityAdmin = !!me?.roles.includes("ADMINISTRADOR_SEGURIDAD");
  const canEditPolicy = isSecurityAdmin;

  async function loadAudit(page = 1) {
    const params = new URLSearchParams({ page: String(page), limit: "50" });
    if (actorId) params.set("actorId", actorId);
    if (eventType.trim()) params.set("eventType", eventType.trim());
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const result = await apiClient<AuditResult>(`/security/audit?${params.toString()}`);
    setAuditResult(result);
    setAuditPage(result.page);
  }

  async function load() {
    const user = await apiClient<User>("/auth/me");
    setMe(user);
    const p = await apiClient<Policy>("/security/policy");
    setPolicy(p);
    if (user.roles.includes("ADMINISTRADOR_SEGURIDAD")) {
      const [s, accountResult] = await Promise.all([
        apiClient<Session[]>("/security/sessions"),
        apiClient<{ data: Account[] }>("/accounts?limit=100"),
      ]);
      setSessions(s);
      setAccounts(accountResult.data);
      await loadAudit(1);
    } else {
      setSessions(await apiClient<Session[]>("/auth/sessions"));
    }
  }

  useEffect(() => { load().catch((err) => setError(err.message)); }, []);

  function setField<K extends keyof Policy>(key: K, value: number) {
    setPolicy((current) => current ? { ...current, [key]: value } : current);
  }

  async function savePolicy(event: FormEvent) {
    event.preventDefault();
    if (!policy) return;
    setSaving(true); setError(""); setMessage("");
    try {
      const updated = await apiClient<Policy>("/security/policy", { method: "PATCH", body: JSON.stringify(policy) });
      setPolicy(updated); setMessage("Política de seguridad actualizada.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No fue posible actualizar la política.");
    } finally { setSaving(false); }
  }

  async function closeSession(session: Session) {
    try {
      await apiClient(`${isSecurityAdmin ? "/security" : "/auth"}/sessions/${session.id}/close`, { method: "POST", body: JSON.stringify({}) });
      setSessions((items) => items.filter((item) => item.id !== session.id));
      setMessage("Sesión cerrada.");
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible cerrar la sesión."); }
  }

  async function applyAuditFilters(event: FormEvent) {
    event.preventDefault();
    setError("");
    try { await loadAudit(1); }
    catch (err) { setError(err instanceof Error ? err.message : "No fue posible consultar la auditoría."); }
  }

  async function exportAccessReport() {
    try {
      const report = await apiClient<unknown>("/accesses/review-report");
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = "reporte-revision-accesos.json"; link.click();
      URL.revokeObjectURL(url);
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible generar el reporte."); }
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold">Seguridad de la plataforma</h1>
        <p className="mt-1 text-sm text-zinc-500">Política de autenticación, sesiones activas y trazabilidad.</p>
      </header>
      {message && <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">{message}</p>}
      {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}

      {policy && (
        <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
          <h2 className="text-lg font-semibold">Política de seguridad</h2>
          <p className="mt-1 text-sm text-zinc-500">El Administrador de configuración puede consultar estos valores. Solo el Administrador de seguridad puede modificarlos.</p>
          <form onSubmit={savePolicy} className="mt-4 grid gap-4 sm:grid-cols-2">
            {([
              ["minimumPasswordLength", "Longitud mínima de contraseña", 10, 128],
              ["maximumFailedAttempts", "Intentos fallidos permitidos", 3, 10],
              ["lockDurationMinutes", "Duración del bloqueo (minutos)", 5, 60],
              ["inactivityMinutes", "Inactividad antes de cerrar sesión (minutos)", 5, 60],
              ["temporaryPasswordValidityHours", "Vigencia de contraseña temporal (horas)", 1, 72],
            ] as const).map(([key, label, min, max]) => (
              <label key={key} className="text-sm">{label}
                <input type="number" min={min} max={max} disabled={!canEditPolicy} value={policy[key]} onChange={(e) => setField(key, Number(e.target.value))} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 disabled:opacity-60 dark:border-zinc-700" />
              </label>
            ))}
            {canEditPolicy && <div className="sm:col-span-2"><button disabled={saving} className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900">{saving ? "Guardando…" : "Guardar política"}</button></div>}
          </form>
          <p className="mt-3 text-xs text-zinc-500">Límites: nunca menos de 10 caracteres, entre 3 y 10 intentos, bloqueo entre 5 y 60 minutos, inactividad entre 5 y 60 minutos y contraseñas temporales con vigencia de 1 a 72 horas.</p>
        </section>
      )}

      <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
        <h2 className="text-lg font-semibold">Sesiones abiertas</h2>
        <p className="mt-1 text-sm text-zinc-500">{isSecurityAdmin ? "El Administrador de seguridad puede consultar y cerrar sesiones de cualquier cuenta." : "Solo se muestran tus propias sesiones."}</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead><tr className="border-b text-zinc-500"><th className="py-2">Cuenta</th><th>Dispositivo</th><th>Dirección IP</th><th>Última actividad</th><th /></tr></thead>
            <tbody>
              {sessions.map((session) => (
                <tr key={session.id} className="border-b border-zinc-100 dark:border-zinc-800">
                  <td className="py-3">{session.fullName || session.username || session.userId.slice(0, 8)}{session.username ? <span className="ml-1 text-xs text-zinc-500">@{session.username}</span> : null}</td>
                  <td>{session.device ?? "No identificado"}</td><td>{session.ipAddress ?? "No disponible"}</td><td>{new Date(session.lastActivityAt).toLocaleString()}</td>
                  <td><button onClick={() => closeSession(session)} className="text-red-600 underline">Cerrar</button></td>
                </tr>
              ))}
              {sessions.length === 0 && <tr><td colSpan={5} className="py-5 text-center text-zinc-500">No hay sesiones abiertas.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {isSecurityAdmin && (
        <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-lg font-semibold">Auditoría de seguridad</h2><p className="mt-1 text-sm text-zinc-500">Consulta de solo lectura con filtros por cuenta, evento y periodo.</p></div>
            <button onClick={exportAccessReport} className="text-sm font-medium underline">Generar reporte de revisión de accesos</button>
          </div>
          <form onSubmit={applyAuditFilters} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-sm lg:col-span-2">Cuenta
              <select value={actorId} onChange={(e) => setActorId(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="">Todas las cuentas</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.fullName} (@{account.username})</option>)}</select>
            </label>
            <label className="text-sm">Tipo de evento<input value={eventType} onChange={(e) => setEventType(e.target.value)} placeholder="LOGIN_FAILED, ROLE_CHANGED…" className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
            <label className="text-sm">Desde<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
            <label className="text-sm">Hasta<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
            <div className="sm:col-span-2 lg:col-span-5"><button className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">Aplicar filtros</button></div>
          </form>
          <p className="mt-4 text-xs text-zinc-500">{auditResult?.total ?? 0} eventos encontrados.</p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead><tr className="border-b text-zinc-500"><th className="py-2">Fecha</th><th>Actor</th><th>Evento</th><th>Objetivo</th><th>IP</th></tr></thead>
              <tbody>
                {(auditResult?.data ?? []).map((event) => <tr key={event.id} className="border-b border-zinc-100 dark:border-zinc-800"><td className="py-3">{new Date(event.occurredAt).toLocaleString()}</td><td>{event.actorUsername ?? "No identificado"}</td><td className="font-medium">{event.eventType}</td><td>{event.targetType} {event.targetId?.slice(0, 8)}</td><td>{event.ipAddress ?? "—"}</td></tr>)}
                {(auditResult?.data.length ?? 0) === 0 && <tr><td colSpan={5} className="py-5 text-center text-zinc-500">No hay eventos para los filtros seleccionados.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <button disabled={!auditResult || auditPage <= 1} onClick={() => loadAudit(auditPage - 1).catch((err) => setError(err.message))} className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-40 dark:border-zinc-700">Anterior</button>
            <span className="text-xs text-zinc-500">Página {auditResult?.page ?? 1} de {auditResult?.totalPages ?? 1}</span>
            <button disabled={!auditResult || auditPage >= auditResult.totalPages} onClick={() => loadAudit(auditPage + 1).catch((err) => setError(err.message))} className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-40 dark:border-zinc-700">Siguiente</button>
          </div>
        </section>
      )}
    </div>
  );
}
