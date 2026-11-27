"use client";

import { FormEvent, useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { downloadAssetTemplate, readAssetExcel } from "@/lib/asset-excel";

type Asset = { _id: string; id: string; name: string; description: string };
type Employee = { id: string; fullName: string; employeeCode?: string; position?: string; department?: string; active: boolean };
type Me = { roles: string[] };
export default function InventoryPage() {
  const [me, setMe] = useState<Me | null>(null);
  const canManage = !!me?.roles.includes("ADMINISTRADOR_CONFIGURACION");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [assetName, setAssetName] = useState(""); const [assetDescription, setAssetDescription] = useState("");
  const [assetExcelFile, setAssetExcelFile] = useState<File | null>(null);
  const [assetExcelPreview, setAssetExcelPreview] = useState<any | null>(null);
  const [assetImportBusy, setAssetImportBusy] = useState(false);
  const [employeeName, setEmployeeName] = useState(""); const [employeeCode, setEmployeeCode] = useState(""); const [position, setPosition] = useState(""); const [department, setDepartment] = useState("");
  const [message, setMessage] = useState(""); const [error, setError] = useState("");
  async function load() {
    const [a, e] = await Promise.all([apiClient<Asset[]>("/assets"), apiClient<Employee[]>("/employees")]);
    setAssets(a); setEmployees(e);
  }
  useEffect(() => {
    apiClient<Me>("/auth/me").then(setMe).then(load).catch((err) => setError(err.message));
  }, []);
  async function createAsset(event: FormEvent) { event.preventDefault(); try { await apiClient("/assets", { method: "POST", body: JSON.stringify({ name: assetName, description: assetDescription }) }); setAssetName(""); setAssetDescription(""); setMessage("Activo registrado."); await load(); } catch (err) { setError(err instanceof Error ? err.message : "No fue posible registrar el activo."); } }
  async function previewAssetExcel(file: File | null) {
    setAssetExcelFile(file); setAssetExcelPreview(null); setError("");
    if (!file) return;
    try { setAssetExcelPreview(await readAssetExcel(file)); }
    catch (err) { setAssetExcelFile(null); setError(err instanceof Error ? err.message : "No fue posible leer la plantilla Excel."); }
  }
  async function importAssetExcel() {
    if (!assetExcelPreview) return;
    setAssetImportBusy(true); setError(""); setMessage("");
    try {
      const existing = await apiClient<any>(`/assets/id/${encodeURIComponent(assetExcelPreview.id)}`);
      const { vulnerableThreats: _threats, vulnerabilities: _vulnerabilities, commonVulnerabilities: _commonVulnerabilities, ...assetPayload } = assetExcelPreview;
      if (existing?._id) {
        await apiClient(`/assets/${existing._id}`, { method: "PUT", body: JSON.stringify(assetPayload) });
        setMessage(`El activo «${assetExcelPreview.name}» fue actualizado desde la plantilla. Vuelve a ejecutar la identificación de amenazas y vulnerabilidades para refrescar los resultados.`);
      } else {
        await apiClient("/assets", { method: "POST", body: JSON.stringify(assetPayload) });
        setMessage(`El activo «${assetExcelPreview.name}» fue registrado desde la plantilla y ya puede ser analizado por el Administrador de riesgos.`);
      }
      setAssetExcelFile(null); setAssetExcelPreview(null); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible guardar el activo de la plantilla."); }
    finally { setAssetImportBusy(false); }
  }
  async function createEmployee(event: FormEvent) { event.preventDefault(); try { await apiClient("/employees", { method: "POST", body: JSON.stringify({ fullName: employeeName, employeeCode, position, department }) }); setEmployeeName(""); setEmployeeCode(""); setPosition(""); setDepartment(""); setMessage("Trabajador registrado como actor del inventario; no se creó una cuenta de plataforma."); await load(); } catch (err) { setError(err instanceof Error ? err.message : "No fue posible registrar el trabajador."); } }
  async function editAsset(asset: Asset) {
    const name = window.prompt("Nombre del activo", asset.name); if (!name?.trim()) return;
    const description = window.prompt("Descripción del activo", asset.description); if (description === null) return;
    try { await apiClient(`/assets/${asset._id}`, { method: "PUT", body: JSON.stringify({ name: name.trim(), description: description.trim() }) }); setMessage("Activo actualizado."); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "No fue posible editar el activo."); }
  }
  async function removeAsset(asset: Asset) { if (!window.confirm(`¿Retirar el activo ${asset.name}?`)) return; try { await apiClient(`/assets/${asset._id}`, { method: "DELETE" }); await load(); } catch (err) { setError(err instanceof Error ? err.message : "No fue posible retirar el activo."); } }
  async function editEmployee(employee: Employee) {
    const fullName = window.prompt("Nombre completo", employee.fullName); if (!fullName?.trim()) return;
    const employeeCode = window.prompt("Identificador", employee.employeeCode ?? ""); if (employeeCode === null) return;
    const position = window.prompt("Cargo", employee.position ?? ""); if (position === null) return;
    const department = window.prompt("Área", employee.department ?? ""); if (department === null) return;
    try { await apiClient(`/employees/${employee.id}`, { method: "PATCH", body: JSON.stringify({ fullName: fullName.trim(), employeeCode, position, department }) }); setMessage("Trabajador actualizado; continúa siendo un actor sin cuenta de plataforma."); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "No fue posible editar el trabajador."); }
  }
  async function deactivateEmployee(employee: Employee) { try { await apiClient(`/employees/${employee.id}`, { method: "DELETE" }); await load(); } catch (err) { setError(err instanceof Error ? err.message : "No fue posible retirar el trabajador."); } }
  return <div className="flex flex-col gap-6"><header><h1 className="text-2xl font-bold">Inventario de la empresa</h1><p className="mt-1 text-sm text-zinc-500">El Administrador de configuración registra equipos, sistemas y trabajadores. Los trabajadores no obtienen una cuenta por estar en este inventario.</p></header>{message && <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">{message}</p>}{error && <p className="text-sm text-red-600">{error}</p>}
    {canManage && <><section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Registrar activo desde plantilla Excel</h2><p className="mt-1 text-sm text-zinc-500">Permite cargar el inventario detallado que utiliza el análisis de amenazas y vulnerabilidades. El ID de la plantilla se conserva para que Riesgos pueda localizar el activo.</p></div><button type="button" onClick={downloadAssetTemplate} className="rounded-md border border-zinc-300 px-3 py-2 text-xs dark:border-zinc-700">Descargar plantilla Excel</button></div><label className="mt-4 block text-sm">Seleccionar plantilla<input type="file" accept=".xlsx,.xls" onChange={(e) => { void previewAssetExcel(e.target.files?.[0] ?? null); e.currentTarget.value = ""; }} className="mt-1 block w-full rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700" /></label>{assetExcelFile && assetExcelPreview && <div className="mt-3 rounded-md bg-zinc-50 p-3 text-sm dark:bg-zinc-900"><p><strong>{assetExcelPreview.name}</strong></p><p className="mt-1 text-xs text-zinc-500">ID externo: {assetExcelPreview.id}</p><p className="mt-1 text-xs text-zinc-500">{assetExcelPreview.description}</p><button type="button" onClick={importAssetExcel} disabled={assetImportBusy} className="mt-3 rounded-md bg-zinc-900 px-3 py-2 text-xs text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">{assetImportBusy ? "Guardando…" : "Registrar / actualizar activo"}</button></div>}</section><div className="grid gap-5 lg:grid-cols-2"><section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="font-semibold">Registro rápido de equipo o sistema</h2><form onSubmit={createAsset} className="mt-3 flex flex-col gap-3"><label className="text-sm">Nombre<input required value={assetName} onChange={(e) => setAssetName(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label><label className="text-sm">Descripción<input required value={assetDescription} onChange={(e) => setAssetDescription(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label><button className="self-start rounded-md bg-zinc-900 px-4 py-2 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900">Registrar activo</button></form></section><section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="font-semibold">Registrar trabajador (sin cuenta)</h2><form onSubmit={createEmployee} className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm sm:col-span-2">Nombre completo<input required value={employeeName} onChange={(e) => setEmployeeName(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label><label className="text-sm">Identificador<input value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label><label className="text-sm">Cargo<input value={position} onChange={(e) => setPosition(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label><label className="text-sm">Área<input value={department} onChange={(e) => setDepartment(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label><div className="flex items-end"><button className="rounded-md bg-zinc-900 px-4 py-2 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900">Registrar trabajador</button></div></form></section></div></>}
    <section><h2 className="text-lg font-semibold">Equipos y sistemas ({assets.length})</h2><div className="mt-3 grid gap-2 sm:grid-cols-2">{assets.map((asset) => <article key={asset._id} className="flex items-start justify-between gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"><div><p className="font-medium">{asset.name}</p><p className="mt-1 text-sm text-zinc-500">{asset.description}</p><p className="mt-1 font-mono text-xs text-zinc-400">{asset.id}</p></div>{canManage && <div className="flex shrink-0 gap-2"><button onClick={() => editAsset(asset)} className="text-xs underline">Editar</button><button onClick={() => removeAsset(asset)} className="text-xs text-red-600 underline">Retirar</button></div>}</article>)}</div></section>
    <section><h2 className="text-lg font-semibold">Trabajadores ({employees.length})</h2><div className="mt-3 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800"><table className="w-full text-left text-sm"><thead className="bg-zinc-50 dark:bg-zinc-900"><tr><th className="px-4 py-3">Nombre</th><th className="px-4 py-3">Identificador</th><th className="px-4 py-3">Cargo / Área</th><th className="px-4 py-3">Estado</th><th></th></tr></thead><tbody>{employees.map((employee) => <tr key={employee.id} className="border-t border-zinc-100 dark:border-zinc-800"><td className="px-4 py-3">{employee.fullName}</td><td>{employee.employeeCode ?? "—"}</td><td>{employee.position ?? "—"} / {employee.department ?? "—"}</td><td>{employee.active ? "Activo" : "Retirado"}</td>{canManage && <td><div className="flex gap-3">{employee.active && <button onClick={() => editEmployee(employee)} className="underline">Editar</button>}{employee.active && <button onClick={() => deactivateEmployee(employee)} className="text-red-600 underline">Retirar</button>}</div></td>}</tr>)}</tbody></table></div></section>
  </div>;
}
