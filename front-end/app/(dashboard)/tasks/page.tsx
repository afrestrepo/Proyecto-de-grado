"use client";

import { FormEvent, useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";

type Risk = { _id: string; severity?: { level?: string }; createdAt?: string; threatId?: string; vulnerabilityId?: string };
type Asset = { _id: string; id?: string; name: string };
type Responsible = { id: string; fullName: string; username: string; hasAccess: boolean };
type Task = {
  id: string; nombre: string; descripcion?: string; tipo?: string; estado: string;
  responsableId?: string | null; activoId?: string | null; riesgoId?: string | null;
  tratamiento?: string | null; fechaLimite?: string | null; amenazaId?: string;
};
type TaskNote = { id: string; texto: string; creadoEn: string };
type TaskDocument = { id: string; nombreArchivo: string; urlArchivo?: string; subidoEn: string };
type TaskDetail = Task & {
  controles?: { id: string; name?: string; family?: string }[];
  notas?: TaskNote[];
  documentos?: TaskDocument[];
  historial?: { accion: string; campo?: string; valorAntes?: string; valorDespues?: string; creadoPor: string; creadoEn: string }[];
  riesgo?: { severity?: { level?: string }; likelihood?: { score?: number }; vulnerabilityId?: string; threatId?: string } | null;
  amenaza?: { description?: string } | null;
  vulnerabilidad?: { cveId?: string; description?: string } | null;
};
type Draft = { nombre: string; descripcion: string; tipo: string; activoId: string; riesgoId: string; tratamiento: string; fechaLimite: string };
const emptyDraft: Draft = { nombre: "", descripcion: "", tipo: "general", activoId: "", riesgoId: "", tratamiento: "", fechaLimite: "" };

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<Responsible[]>([]);
  const [usersByTask, setUsersByTask] = useState<Record<string, Responsible[]>>({});
  const [assets, setAssets] = useState<Asset[]>([]);
  const [risks, setRisks] = useState<Risk[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, TaskDetail>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("general");
  const [assetId, setAssetId] = useState("");
  const [riskId, setRiskId] = useState("");
  const [treatment, setTreatment] = useState("");
  const [deadline, setDeadline] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [assignTo, setAssignTo] = useState<Record<string, string>>({});
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [responsibleFilter, setResponsibleFilter] = useState("");
  const [assetFilter, setAssetFilter] = useState("");
  const [riskFilter, setRiskFilter] = useState("");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [documentBusy, setDocumentBusy] = useState<Record<string, boolean>>({});

  async function load() {
    setError("");
    const params = new URLSearchParams();
    if (statusFilter) params.set("estado", statusFilter);
    if (typeFilter.trim()) params.set("tipo", typeFilter.trim());
    if (unassignedOnly) params.set("sinResponsable", "true");
    else if (responsibleFilter) params.set("responsableId", responsibleFilter);
    if (assetFilter) params.set("activoId", assetFilter);
    if (riskFilter) params.set("riesgoId", riskFilter);
    const [t, u, a, r] = await Promise.all([
      apiClient<Task[]>(`/tasks${params.toString() ? `?${params.toString()}` : ""}`),
      apiClient<Responsible[]>("/accesses/responsibles"),
      apiClient<Asset[]>("/assets"),
      apiClient<Risk[]>("/risk-assessments?limit=100&skip=0"),
    ]);
    setTasks(t); setUsers(u); setAssets(a); setRisks(r);
  }
  useEffect(() => { load().catch((err) => setError(err.message)); }, [statusFilter, typeFilter, unassignedOnly, responsibleFilter, assetFilter, riskFilter]);

  function setCreateField<K extends keyof Draft>(key: K, value: Draft[K]) {
    // Mantener el formulario inicial sencillo y coherente con los campos del DTO.
    if (key === "nombre") setName(value as string);
    if (key === "descripcion") setDescription(value as string);
    if (key === "tipo") setType(value as string);
    if (key === "activoId") setAssetId(value as string);
    if (key === "riesgoId") setRiskId(value as string);
    if (key === "tratamiento") setTreatment(value as string);
    if (key === "fechaLimite") setDeadline(value as string);
  }

  async function create(event: FormEvent) {
    event.preventDefault(); setError(""); setMessage("");
    try {
      await apiClient("/tasks", { method: "POST", body: JSON.stringify({
        nombre: name, descripcion: description, tipo: type,
        activoId: assetId || undefined, riesgoId: riskId || undefined,
        tratamiento: treatment || undefined, fechaLimite: deadline || undefined,
      }) });
      setName(""); setDescription(""); setAssetId(""); setRiskId(""); setTreatment(""); setDeadline("");
      setMessage("Tarea creada en estado Pendiente y sin responsable."); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible crear la tarea."); }
  }

  async function loadResponsibleOptions(task: Task) {
    if (usersByTask[task.id]) return;
    try {
      const query = new URLSearchParams();
      if (task.activoId) query.set("assetId", task.activoId);
      query.set("taskId", task.id);
      const options = await apiClient<Responsible[]>(`/accesses/responsibles?${query.toString()}`);
      setUsersByTask((old) => ({ ...old, [task.id]: options }));
    } catch (err) { setError(err instanceof Error ? err.message : "No se pudieron consultar los responsables."); }
  }

  async function assign(task: Task) {
    const userId = assignTo[task.id]; if (!userId) return;
    setError(""); setMessage("");
    try {
      const result = await apiClient<{ assigned: boolean; accessPending?: boolean }>(`/tasks/${task.id}/assign`, { method: "PATCH", body: JSON.stringify({ userId, reason: `Asignación de la tarea: ${task.nombre}` }) });
      setMessage(result.accessPending ? "Se solicitó el acceso al Administrador de seguridad. La tarea quedará asignada cuando apruebe la solicitud." : "Tarea asignada.");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible asignar la tarea."); }
  }

  async function finish(task: Task, action: "close" | "cancel") {
    let body = {};
    if (action === "cancel") {
      const reason = window.prompt("Motivo de cancelación"); if (!reason?.trim()) return; body = { reason };
    }
    try {
      await apiClient(`/tasks/${task.id}/${action}`, { method: "POST", body: JSON.stringify(body) });
      setMessage(action === "close" ? "Tarea cerrada y accesos temporales retirados." : "Tarea cancelada y accesos temporales retirados."); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible completar la acción."); }
  }

  function startEdit(task: Task) {
    setEditingId(task.id);
    setDraft({ nombre: task.nombre, descripcion: task.descripcion ?? "", tipo: task.tipo ?? "general", activoId: task.activoId ?? "", riesgoId: task.riesgoId ?? "", tratamiento: task.tratamiento ?? "", fechaLimite: task.fechaLimite ? task.fechaLimite.slice(0, 10) : "" });
  }

  async function archiveTask(task: Task) {
    if (!window.confirm(`¿Retirar la tarea «${task.nombre}» del listado? Su historial se conservará.`)) return;
    setError(""); setMessage("");
    try {
      await apiClient(`/tasks/${task.id}`, { method: "DELETE" });
      setMessage("Tarea retirada del listado; su historial se conserva para auditoría y consulta.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No fue posible retirar la tarea.");
    }
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault(); if (!editingId) return;
    try {
      await apiClient(`/tasks/${editingId}`, { method: "PATCH", body: JSON.stringify({
        nombre: draft.nombre, descripcion: draft.descripcion, tipo: draft.tipo,
        activoId: draft.activoId || null, riesgoId: draft.riesgoId || null,
        tratamiento: draft.tratamiento || null, fechaLimite: draft.fechaLimite || null,
      }) });
      setEditingId(null); setMessage("Tarea actualizada; los cambios quedaron en su historial."); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible editar la tarea."); }
  }

  async function refreshTaskDetail(taskId: string) {
    const [detail, notas, documentos] = await Promise.all([
      apiClient<TaskDetail>(`/tasks/${taskId}`),
      apiClient<TaskNote[]>(`/tasks/${taskId}/notes`),
      apiClient<TaskDocument[]>(`/tasks/${taskId}/documents`),
    ]);
    setDetails((old) => ({ ...old, [taskId]: { ...detail, notas, documentos } }));
  }

  async function toggleDetails(task: Task) {
    if (expandedId === task.id) { setExpandedId(null); return; }
    setExpandedId(task.id);
    try { await refreshTaskDetail(task.id); }
    catch (err) { setError(err instanceof Error ? err.message : "No fue posible consultar el detalle."); }
  }

  async function addNote(taskId: string) {
    const texto = (noteDrafts[taskId] ?? "").trim();
    if (!texto) return;
    setError(""); setMessage("");
    try {
      await apiClient(`/tasks/${taskId}/notes`, { method: "POST", body: JSON.stringify({ texto }) });
      setNoteDrafts((old) => ({ ...old, [taskId]: "" }));
      await refreshTaskDetail(taskId);
      setMessage("Nota agregada al historial de la tarea.");
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible agregar la nota."); }
  }

  async function editNote(taskId: string, note: TaskNote) {
    const texto = window.prompt("Editar nota", note.texto);
    if (texto === null || !texto.trim() || texto.trim() === note.texto) return;
    try {
      await apiClient(`/tasks/notes/${note.id}`, { method: "PATCH", body: JSON.stringify({ texto: texto.trim() }) });
      await refreshTaskDetail(taskId);
      setMessage("Nota actualizada; el cambio quedó registrado.");
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible editar la nota."); }
  }

  async function deleteNote(taskId: string, note: TaskNote) {
    if (!window.confirm("¿Eliminar esta nota? La operación quedará registrada en el historial.")) return;
    try {
      await apiClient(`/tasks/notes/${note.id}`, { method: "DELETE" });
      await refreshTaskDetail(taskId);
      setMessage("Nota eliminada y operación registrada.");
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible eliminar la nota."); }
  }

  async function uploadDocument(taskId: string, file?: File) {
    if (!file) return;
    setDocumentBusy((old) => ({ ...old, [taskId]: true })); setError(""); setMessage("");
    try {
      const form = new FormData();
      form.append("file", file);
      await apiClient(`/tasks/${taskId}/documents`, { method: "POST", body: form });
      await refreshTaskDetail(taskId);
      setMessage(`Documento «${file.name}» adjuntado.`);
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible adjuntar el documento."); }
    finally { setDocumentBusy((old) => ({ ...old, [taskId]: false })); }
  }

  async function renameDocument(taskId: string, doc: TaskDocument) {
    const nombreArchivo = window.prompt("Nombre del documento", doc.nombreArchivo);
    if (nombreArchivo === null || !nombreArchivo.trim() || nombreArchivo.trim() === doc.nombreArchivo) return;
    try {
      await apiClient(`/tasks/documents/${doc.id}`, { method: "PATCH", body: JSON.stringify({ nombreArchivo: nombreArchivo.trim() }) });
      await refreshTaskDetail(taskId);
      setMessage("Nombre del documento actualizado.");
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible renombrar el documento."); }
  }

  async function deleteDocument(taskId: string, doc: TaskDocument) {
    if (!window.confirm(`¿Eliminar el documento «${doc.nombreArchivo}»?`)) return;
    try {
      await apiClient(`/tasks/documents/${doc.id}`, { method: "DELETE" });
      await refreshTaskDetail(taskId);
      setMessage("Documento eliminado y operación registrada.");
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible eliminar el documento."); }
  }

  const draftField = (key: keyof Draft, value: string) => setDraft((current) => ({ ...current, [key]: value }));

  return (
    <div className="flex flex-col gap-6">
      <header><h1 className="text-2xl font-bold">Gestión de tareas</h1><p className="mt-1 text-sm text-zinc-500">Crea acciones derivadas del análisis, asígnalas a responsables y valida su cierre.</p></header>
      {message && <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">{message}</p>}
      {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}

      <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
        <h2 className="text-lg font-semibold">Crear tarea</h2>
        <form onSubmit={create} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Título<input required maxLength={200} value={name} onChange={(e) => setCreateField("nombre", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
          <label className="text-sm">Tipo<input required value={type} onChange={(e) => setCreateField("tipo", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
          <label className="text-sm sm:col-span-2">Descripción<textarea value={description} onChange={(e) => setCreateField("descripcion", e.target.value)} rows={3} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
          <label className="text-sm">Activo (opcional)<select value={assetId} onChange={(e) => setCreateField("activoId", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="">Sin activo vinculado</option>{assets.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}</select></label>
          <label className="text-sm">Riesgo (opcional)<select value={riskId} onChange={(e) => setCreateField("riesgoId", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="">Sin riesgo vinculado</option>{risks.map((r) => <option key={r._id} value={r._id}>{r.severity?.level ?? "Sin severidad"} · {r._id.slice(-8)}</option>)}</select></label>
          <label className="text-sm">Tratamiento (opcional)<select value={treatment} onChange={(e) => setCreateField("tratamiento", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="">Sin tratamiento</option><option value="mitigar">Mitigar</option><option value="evitar">Evadir (evitar)</option><option value="transferir">Transferir</option><option value="aceptar">Aceptar</option></select></label>
          <label className="text-sm">Fecha límite (opcional)<input type="date" value={deadline} onChange={(e) => setCreateField("fechaLimite", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
          <div className="sm:col-span-2"><button className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">Crear tarea</button></div>
        </form>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold">Tareas registradas ({tasks.length})</h2><p className="text-xs text-zinc-500">Incluye tareas sin responsable, por ejemplo, las liberadas al desactivar una cuenta.</p></div>
          <div className="flex flex-wrap gap-2"><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"><option value="">Todos los estados</option><option value="pendiente">Pendiente</option><option value="en curso">En curso</option><option value="completada">Completada</option><option value="cerrada">Cerrada</option><option value="cancelada">Cancelada</option></select><input value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} placeholder="Tipo" className="w-28 rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700" /><select value={unassignedOnly ? "none" : responsibleFilter} onChange={(e) => { setUnassignedOnly(e.target.value === "none"); setResponsibleFilter(e.target.value === "none" ? "" : e.target.value); }} className="rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"><option value="">Todos los responsables</option><option value="none">Sin responsable</option>{users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</select><select value={assetFilter} onChange={(e) => setAssetFilter(e.target.value)} className="rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"><option value="">Todos los activos</option>{assets.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}</select><select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"><option value="">Todos los riesgos</option>{risks.map((r) => <option key={r._id} value={r._id}>{r.severity?.level ?? "Riesgo"} · {r._id.slice(-8)}</option>)}</select></div>
        </div>

        <div className="mt-3 flex flex-col gap-3">
          {tasks.map((task) => {
            const options = usersByTask[task.id] ?? users;
            return (
              <article key={task.id} className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                {editingId === task.id ? (
                  <form onSubmit={saveEdit} className="grid gap-3 sm:grid-cols-2">
                    <label className="text-sm">Título<input required value={draft.nombre} onChange={(e) => draftField("nombre", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
                    <label className="text-sm">Tipo<input value={draft.tipo} onChange={(e) => draftField("tipo", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
                    <label className="text-sm sm:col-span-2">Descripción<textarea value={draft.descripcion} onChange={(e) => draftField("descripcion", e.target.value)} rows={2} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
                    <label className="text-sm">Activo<select value={draft.activoId} onChange={(e) => draftField("activoId", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="">Sin activo</option>{assets.map((asset) => <option key={asset._id} value={asset._id}>{asset.name}</option>)}</select></label>
                    <label className="text-sm">Riesgo<select value={draft.riesgoId} onChange={(e) => draftField("riesgoId", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="">Sin riesgo</option>{risks.map((risk) => <option key={risk._id} value={risk._id}>{risk.severity?.level ?? "Sin severidad"} · {risk._id.slice(-8)}</option>)}</select></label>
                    <label className="text-sm">Tratamiento<select value={draft.tratamiento} onChange={(e) => draftField("tratamiento", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="">Sin tratamiento</option><option value="mitigar">Mitigar</option><option value="evitar">Evadir (evitar)</option><option value="transferir">Transferir</option><option value="aceptar">Aceptar</option></select></label>
                    <label className="text-sm">Fecha límite<input type="date" value={draft.fechaLimite} onChange={(e) => draftField("fechaLimite", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
                    <div className="flex gap-2 sm:col-span-2"><button className="rounded-md bg-zinc-900 px-3 py-2 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">Guardar cambios</button><button type="button" onClick={() => setEditingId(null)} className="rounded-md border border-zinc-300 px-3 py-2 text-xs dark:border-zinc-700">Cancelar</button></div>
                  </form>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div><h3 className="font-semibold">{task.nombre}</h3><p className="mt-1 text-xs text-zinc-500">{task.tipo ?? "General"} · {task.estado} · {task.fechaLimite ? new Date(task.fechaLimite).toLocaleDateString() : "Sin fecha límite"}</p>{task.descripcion && <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">{task.descripcion}</p>}<p className="mt-2 text-xs text-zinc-500">Responsable: {users.find((u) => u.id === task.responsableId)?.fullName ?? (task.responsableId ? task.responsableId.slice(0, 8) : "Sin responsable")}</p><p className="mt-1 text-xs text-zinc-500">Activo: {assets.find((a) => a._id === task.activoId)?.name ?? (task.activoId ? task.activoId.slice(0, 8) : "No vinculado")} · Riesgo: {task.riesgoId ? task.riesgoId.slice(-8) : "No vinculado"} · Tratamiento: {task.tratamiento ?? "No definido"}</p></div>
                      <div className="flex flex-wrap gap-2">{task.estado === "completada" && <button onClick={() => finish(task, "close")} className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs text-white">Validar y cerrar</button>}{! ["cerrada", "cancelada"].includes(task.estado) && <><button onClick={() => startEdit(task)} className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs dark:border-zinc-700">Editar</button><button onClick={() => finish(task, "cancel")} className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs dark:border-zinc-700">Cancelar</button><button onClick={() => archiveTask(task)} className="rounded-md border border-red-300 px-3 py-1.5 text-xs text-red-700 dark:border-red-900 dark:text-red-300">Eliminar / archivar</button></>}</div>
                    </div>
                    {! ["cerrada", "cancelada"].includes(task.estado) && <div className="mt-4 flex flex-wrap gap-2"><select value={assignTo[task.id] ?? ""} onFocus={() => loadResponsibleOptions(task)} onChange={(e) => setAssignTo((old) => ({ ...old, [task.id]: e.target.value }))} className="min-w-56 rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"><option value="">Seleccionar responsable</option>{options.map((u) => <option key={u.id} value={u.id}>{u.fullName}{task.activoId && !u.hasAccess ? " (requiere aprobación de acceso)" : " (con acceso)"}</option>)}</select><button onClick={() => assign(task)} disabled={!assignTo[task.id]} className="rounded-md bg-zinc-900 px-3 py-2 text-xs font-medium text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900">Asignar / reasignar</button></div>}
                    <button onClick={() => toggleDetails(task)} className="mt-3 text-xs font-medium underline">{expandedId === task.id ? "Ocultar detalle" : "Ver riesgo, amenaza, vulnerabilidad, controles e historial"}</button>
                    {expandedId === task.id && <div className="mt-3 grid gap-3 rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-900 sm:grid-cols-2">{details[task.id] ? <><div><strong>Riesgo</strong><p className="text-xs text-zinc-600 dark:text-zinc-300">Severidad: {details[task.id].riesgo?.severity?.level ?? "No disponible"} · Probabilidad: {details[task.id].riesgo?.likelihood?.score ?? "—"}</p><p className="break-all text-xs text-zinc-500">ID: {details[task.id].riesgoId ?? "No vinculado"}</p></div><div><strong>Amenaza</strong><p className="text-xs text-zinc-600 dark:text-zinc-300">{details[task.id].amenaza?.description ?? details[task.id].amenazaId ?? "No vinculada"}</p></div><div><strong>Vulnerabilidad</strong><p className="text-xs text-zinc-600 dark:text-zinc-300">{details[task.id].vulnerabilidad?.cveId ?? details[task.id].vulnerabilidad?.description ?? "No vinculada o no disponible"}</p></div><div><strong>Controles</strong><p className="text-xs text-zinc-600 dark:text-zinc-300">{details[task.id].controles?.map((control) => control.name ?? control.id).join(", ") || "Sin controles asociados"}</p></div><div className="sm:col-span-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-700">
                          <strong>Notas de la tarea</strong>
                          <div className="mt-2 flex flex-col gap-2">{details[task.id].notas?.length ? details[task.id].notas.map((note) => <div key={note.id} className="flex flex-wrap items-start justify-between gap-2 rounded bg-white p-2 dark:bg-zinc-800"><div className="min-w-0"><p className="whitespace-pre-wrap text-xs">{note.texto}</p><p className="mt-1 text-[11px] text-zinc-500">{new Date(note.creadoEn).toLocaleString()}</p></div><div className="flex gap-2"><button type="button" onClick={() => editNote(task.id, note)} className="text-xs underline">Editar</button><button type="button" onClick={() => deleteNote(task.id, note)} className="text-xs text-red-600 underline">Eliminar</button></div></div>) : <p className="text-xs text-zinc-500">No hay notas registradas.</p>}</div>
                          <div className="mt-3 flex flex-col gap-2 sm:flex-row"><textarea value={noteDrafts[task.id] ?? ""} onChange={(e) => setNoteDrafts((old) => ({ ...old, [task.id]: e.target.value }))} rows={2} maxLength={4000} placeholder="Escribir una nota para la tarea" className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-xs dark:border-zinc-700"/><button type="button" onClick={() => addNote(task.id)} disabled={!(noteDrafts[task.id] ?? "").trim()} className="rounded-md bg-zinc-900 px-3 py-2 text-xs text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900">Agregar nota</button></div>
                        </div>
                        <div className="sm:col-span-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-700">
                          <div className="flex flex-wrap items-center justify-between gap-2"><strong>Documentos</strong><label className="cursor-pointer rounded-md border border-zinc-300 px-3 py-1.5 text-xs dark:border-zinc-700">{documentBusy[task.id] ? "Subiendo…" : "Adjuntar archivo"}<input type="file" className="hidden" disabled={!!documentBusy[task.id]} onChange={(e) => { const file = e.target.files?.[0]; void uploadDocument(task.id, file); e.currentTarget.value = ""; }}/></label></div>
                          <div className="mt-2 flex flex-col gap-2">{details[task.id].documentos?.length ? details[task.id].documentos.map((doc) => <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-white p-2 dark:bg-zinc-800"><div className="min-w-0"><a href={`${(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000").replace(/\/$/, "")}/tasks/documents/${doc.id}/download`} target="_blank" rel="noreferrer" className="break-all text-xs text-blue-600 underline dark:text-blue-400">{doc.nombreArchivo}</a><p className="text-[11px] text-zinc-500">{new Date(doc.subidoEn).toLocaleString()}</p></div><div className="flex gap-2"><button type="button" onClick={() => renameDocument(task.id, doc)} className="text-xs underline">Renombrar</button><button type="button" onClick={() => deleteDocument(task.id, doc)} className="text-xs text-red-600 underline">Eliminar</button></div></div>) : <p className="text-xs text-zinc-500">No hay documentos adjuntos.</p>}</div>
                        </div>
                        <div className="sm:col-span-2"><strong>Historial inmutable</strong><div className="mt-1 flex flex-col gap-1">{details[task.id].historial?.map((event, index) => <p key={`${event.creadoEn}-${index}`} className="text-xs text-zinc-500">{new Date(event.creadoEn).toLocaleString()} · {event.accion} · {event.campo ?? ""}: {event.valorAntes ?? "—"} → {event.valorDespues ?? "—"}</p>)}</div></div></> : <p className="text-xs text-zinc-500">Cargando detalle…</p>}</div>}
                  </>
                )}
              </article>
            );
          })}
          {tasks.length === 0 && <p className="rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">No hay tareas registradas.</p>}
        </div>
      </section>
    </div>
  );
}
