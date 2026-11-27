"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";

type Vulnerability = {
  _id: string;
  cveId: string;
  state: string;
  publishedDate?: string;
  lastUpdatedDate?: string;
  descriptions?: { lang: string; value: string }[];
  affected?: { vendor: string; product: string }[];
  metrics?: { cvssV3_1?: { baseScore?: number; baseSeverity?: string }; cvssV4_0?: { baseScore?: number; baseSeverity?: string } }[];
};
type PageResult = { data: Vulnerability[]; page: number; limit: number; total: number; totalPages: number };
type Me = { roles: string[] };

export default function VulnerabilitiesPage() {
  const [me, setMe] = useState<Me | null>(null);
  const canManage = !!me?.roles.includes("ADMINISTRADOR_CONFIGURACION");
  const [records, setRecords] = useState<Vulnerability[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [cveId, setCveId] = useState("");
  const [description, setDescription] = useState("");
  const [state, setState] = useState("PUBLISHED");
  const [startYear, setStartYear] = useState(2024);
  const [endYear, setEndYear] = useState(new Date().getFullYear());
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (search.trim()) params.set("q", search.trim());
    const result = await apiClient<PageResult>(`/vulnerabilities?${params.toString()}`);
    setRecords(result.data); setTotal(result.total); setTotalPages(result.totalPages);
  }, [page, search]);

  useEffect(() => {
    apiClient<Me>("/auth/me").then(setMe).catch((err) => setError(err.message));
  }, []);
  useEffect(() => { load().catch((err) => setError(err.message)); }, [load]);

  async function create(event: FormEvent) {
    event.preventDefault(); setError(""); setMessage("");
    try {
      await apiClient("/vulnerabilities", { method: "POST", body: JSON.stringify({ cveId, state, publishedDate: new Date().toISOString(), lastUpdatedDate: new Date().toISOString(), descriptions: [{ lang: "es", value: description }] }) });
      setCveId(""); setDescription(""); setMessage("Vulnerabilidad agregada al catálogo."); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible crear la vulnerabilidad."); }
  }

  async function edit(record: Vulnerability) {
    const currentDescription = record.descriptions?.[0]?.value ?? "";
    const nextDescription = window.prompt(`Descripción de ${record.cveId}`, currentDescription);
    if (nextDescription === null || !nextDescription.trim()) return;
    const nextState = window.prompt("Estado (PUBLISHED, REJECTED, RESERVED o DISPUTED)", record.state);
    if (nextState === null) return;
    try {
      await apiClient(`/vulnerabilities/${record._id}`, { method: "PUT", body: JSON.stringify({ descriptions: [{ lang: "es", value: nextDescription.trim() }], state: nextState.trim().toUpperCase(), lastUpdatedDate: new Date().toISOString() }) });
      setMessage(`${record.cveId} actualizado.`); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible editar la vulnerabilidad."); }
  }

  async function remove(record: Vulnerability) {
    if (!window.confirm(`¿Eliminar ${record.cveId} del catálogo conocido?`)) return;
    try { await apiClient(`/vulnerabilities/${record._id}`, { method: "DELETE" }); setMessage(`${record.cveId} eliminado del catálogo.`); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "No fue posible eliminar la vulnerabilidad."); }
  }

  async function syncRepository() {
    setSyncing(true); setError(""); setMessage("Descargando o actualizando el repositorio CVE…");
    try {
      const result = await apiClient<{ message: string; stats: { totalFiles: number; yearDirs: number[] } }>("/cve-ingest/repository-sync", { method: "POST", body: JSON.stringify({}) });
      setMessage(`${result.message}. Archivos: ${result.stats.totalFiles}; años disponibles: ${result.stats.yearDirs.join(", ") || "ninguno"}.`);
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible sincronizar el repositorio CVE."); }
    finally { setSyncing(false); }
  }

  async function ingest(event: FormEvent) {
    event.preventDefault(); setSyncing(true); setError(""); setMessage("Importando vulnerabilidades CVE. El proceso puede tardar según el rango seleccionado…");
    try {
      await apiClient("/cve-ingest/repository-sync", { method: "POST", body: JSON.stringify({}) });
      const result = await apiClient<{ message: string; summary: { processed: number; inserted: number; updated: number; failed: number; duration: number } }>(`/cve-ingest/sync?startYear=${startYear}&endYear=${endYear}`, { method: "POST", body: JSON.stringify({}) });
      const summary = result.summary;
      setMessage(`${result.message}. Procesadas: ${summary.processed}; nuevas: ${summary.inserted}; actualizadas: ${summary.updated}; fallidas: ${summary.failed}; duración: ${(summary.duration / 1000).toFixed(1)} s.`);
      setPage(1); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible importar las vulnerabilidades CVE."); }
    finally { setSyncing(false); }
  }

  return <div className="flex flex-col gap-6">
    <header><h1 className="text-2xl font-bold">Catálogo de vulnerabilidades conocidas</h1><p className="mt-1 text-sm text-zinc-500">Consulta de CVE para el Administrador de riesgos y mantenimiento / sincronización por el Administrador de configuración.</p></header>
    {message && <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">{message}</p>}
    {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}

    {canManage && <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
      <h2 className="text-lg font-semibold">Cargar y sincronizar CVE</h2>
      <p className="mt-1 text-sm text-zinc-500">Primero actualiza el repositorio público y después importa los registros del rango de años seleccionado.</p>
      <div className="mt-4 flex flex-wrap gap-3"><button disabled={syncing} onClick={syncRepository} className="rounded-md border border-zinc-300 px-4 py-2 text-sm disabled:opacity-50 dark:border-zinc-700">Actualizar repositorio CVE</button>
        <form onSubmit={ingest} className="flex flex-wrap items-end gap-2"><label className="text-xs">Año inicial<input type="number" min={1999} max={2100} value={startYear} onChange={(e) => setStartYear(Number(e.target.value))} className="mt-1 block w-28 rounded-md border border-zinc-300 bg-transparent px-2 py-2 text-sm dark:border-zinc-700" /></label><label className="text-xs">Año final<input type="number" min={1999} max={2100} value={endYear} onChange={(e) => setEndYear(Number(e.target.value))} className="mt-1 block w-28 rounded-md border border-zinc-300 bg-transparent px-2 py-2 text-sm dark:border-zinc-700" /></label><button disabled={syncing || startYear > endYear} className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">{syncing ? "Procesando…" : "Importar vulnerabilidades"}</button></form></div>
      <p className="mt-3 text-xs text-zinc-500">La sincronización descarga/actualiza datos externos. No cierres el proceso del backend mientras esté importando.</p>
    </section>}

    {canManage && <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="text-lg font-semibold">Agregar registro manual</h2><form onSubmit={create} className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm">Identificador CVE<input required pattern="CVE-[0-9]{4}-[0-9]{4,}" value={cveId} onChange={(e) => setCveId(e.target.value.toUpperCase())} placeholder="CVE-2026-12345" className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label><label className="text-sm">Estado<select value={state} onChange={(e) => setState(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option>PUBLISHED</option><option>REJECTED</option><option>RESERVED</option><option>DISPUTED</option></select></label><label className="text-sm sm:col-span-2">Descripción<textarea required maxLength={10000} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label><div className="sm:col-span-2"><button className="rounded-md bg-zinc-900 px-4 py-2 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900">Agregar al catálogo</button></div></form></section>}

    <section><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold">Registros ({total})</h2><p className="text-xs text-zinc-500">Página {page} de {totalPages}; se muestran 25 registros por página.</p></div><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Buscar CVE, descripción, fabricante o producto" className="w-full max-w-md rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700" /></div>
      <div className="mt-3 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-zinc-50 dark:bg-zinc-900"><tr><th className="px-3 py-3">CVE</th><th className="px-3 py-3">Estado</th><th className="px-3 py-3">Descripción</th><th className="px-3 py-3">Fabricante / producto</th><th className="px-3 py-3">CVSS</th>{canManage && <th className="px-3 py-3">Acciones</th>}</tr></thead><tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">{records.map((item) => { const metric = item.metrics?.[0]?.cvssV4_0 ?? item.metrics?.[0]?.cvssV3_1; return <tr key={item._id}><td className="px-3 py-3 font-mono text-xs">{item.cveId}</td><td className="px-3 py-3">{item.state}</td><td className="max-w-md px-3 py-3">{item.descriptions?.[0]?.value ?? "—"}</td><td className="px-3 py-3">{item.affected?.slice(0, 2).map((a) => `${a.vendor} / ${a.product}`).join("; ") ?? "—"}</td><td className="px-3 py-3">{metric?.baseScore ?? "—"} {metric?.baseSeverity ?? ""}</td>{canManage && <td className="px-3 py-3"><div className="flex gap-3"><button onClick={() => edit(item)} className="underline">Editar</button><button onClick={() => remove(item)} className="text-red-600 underline">Eliminar</button></div></td>}</tr>; })}{records.length === 0 && <tr><td colSpan={canManage ? 6 : 5} className="px-3 py-8 text-center text-zinc-500">No se encontraron vulnerabilidades.</td></tr>}</tbody></table></div>
      <div className="mt-3 flex items-center justify-between"><button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-40 dark:border-zinc-700">Anterior</button><span className="text-xs text-zinc-500">{records.length} de {total}</span><button disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-40 dark:border-zinc-700">Siguiente</button></div>
    </section>
  </div>;
}
