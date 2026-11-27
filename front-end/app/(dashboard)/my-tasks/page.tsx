"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000").replace(/\/$/, "");
type HistoryEntry = { accion: string; campo?: string; valorAntes?: string; valorDespues?: string; creadoPor: string; creadoEn: string };
type TaskNote = { id: string; texto: string; creadoEn: string };
type TaskDocument = { id: string; nombreArchivo: string; urlArchivo?: string; subidoEn: string };
type Control = { id: string; name?: string; family?: string };
type Task = {
  id: string; nombre: string; descripcion?: string; tipo?: string; estado: string; fechaLimite?: string;
  activoId?: string; activo?: { _id?: string; name?: string; id?: string }; tratamiento?: string;
  riesgoId?: string; riesgo?: { severity?: { level?: string }; likelihood?: { score?: number }; vulnerabilityId?: string; threatId?: string } | null;
  amenaza?: { description?: string } | null; vulnerabilidad?: { cveId?: string; description?: string } | null;
  controles?: Control[]; historial?: HistoryEntry[]; notas?: TaskNote[]; documentos?: TaskDocument[];
};

export default function MyTasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  async function load() { setTasks(await apiClient<Task[]>("/tasks")); }
  useEffect(() => { load().catch((err) => setError(err.message)); }, []);

  async function update(task: Task, estado: string) {
    setError(""); setMessage("");
    try {
      await apiClient(`/tasks/${task.id}/status`, { method: "PATCH", body: JSON.stringify({ estado }) });
      setMessage("Estado actualizado."); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "No se pudo actualizar la tarea."); }
  }

  async function toggleDetails(task: Task) {
    if (expandedId === task.id) { setExpandedId(null); return; }
    setExpandedId(task.id);
    try {
      const [detail, notas, documentos] = await Promise.all([
        apiClient<Task>(`/tasks/${task.id}`),
        apiClient<TaskNote[]>(`/tasks/${task.id}/notes`),
        apiClient<TaskDocument[]>(`/tasks/${task.id}/documents`),
      ]);
      setTasks((items) => items.map((item) => item.id === task.id ? { ...detail, notas, documentos } : item));
    } catch (err) { setError(err instanceof Error ? err.message : "No se pudo consultar el detalle."); }
  }

  const options = [
    { value: "pendiente", label: "Pendiente" },
    { value: "en curso", label: "En curso" },
    { value: "completada", label: "Completada" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <header><h1 className="text-2xl font-bold">Mis tareas</h1><p className="mt-1 text-sm text-zinc-500">Solo aparecen las tareas asignadas a tu cuenta. Puedes informar el avance, pero no cerrar, cancelar ni reasignar tareas.</p></header>
      {message && <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-col gap-3">
        {tasks.map((task) => (
          <article key={task.id} className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-semibold">{task.nombre}</h2>
                <p className="mt-1 text-xs text-zinc-500">{task.tipo ?? "General"} · {task.estado} · {task.fechaLimite ? `Fecha límite: ${new Date(task.fechaLimite).toLocaleDateString()}` : "Sin fecha límite"}</p>
                {task.descripcion && <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-300">{task.descripcion}</p>}
                {task.activo && <p className="mt-2 text-xs text-zinc-500">Activo con acceso vigente: <strong>{task.activo.name ?? task.activo.id ?? task.activo._id}</strong></p>}
                <p className="mt-2 text-xs text-zinc-500">Tratamiento: {task.tratamiento ?? "No definido"} · Severidad del riesgo: {task.riesgo?.severity?.level ?? "No disponible"}</p>
              </div>
              {! ["cerrada", "cancelada"].includes(task.estado) && (
                <label className="text-sm">Actualizar estado
                  <select value={task.estado} onChange={(e) => update(task, e.target.value)} className="mt-1 block rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700">
                    {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
              )}
            </div>
            <button onClick={() => toggleDetails(task)} className="mt-4 text-sm font-medium underline">{expandedId === task.id ? "Ocultar contexto de la tarea" : "Consultar riesgo, vulnerabilidades, controles, documentos e historial"}</button>
            {expandedId === task.id && (
              <div className="mt-3 grid gap-4 rounded-lg bg-zinc-50 p-4 dark:bg-zinc-900 sm:grid-cols-2">
                <div><strong className="text-sm">Riesgo vinculado</strong><p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">Severidad: {task.riesgo?.severity?.level ?? "No disponible"} · Probabilidad: {task.riesgo?.likelihood?.score ?? "—"}</p><p className="break-all text-xs text-zinc-500">Identificador: {task.riesgoId ?? "Sin riesgo vinculado"}</p></div>
                <div><strong className="text-sm">Amenaza</strong><p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">{task.amenaza?.description ?? "No hay amenaza asociada disponible."}</p></div>
                <div><strong className="text-sm">Vulnerabilidad</strong><p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">{task.vulnerabilidad?.cveId ?? task.vulnerabilidad?.description ?? "No hay vulnerabilidad asociada disponible."}</p></div>
                <div><strong className="text-sm">Controles relacionados</strong><p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">{task.controles?.map((control) => control.name ?? control.id).join(", ") || "Sin controles asociados."}</p></div>
                <div><strong className="text-sm">Notas</strong><div className="mt-1 flex flex-col gap-1">{task.notas?.map((note) => <p key={note.id} className="text-xs text-zinc-600 dark:text-zinc-300">{note.texto} · {new Date(note.creadoEn).toLocaleString()}</p>) ?? <p className="text-xs text-zinc-500">Sin notas.</p>}</div></div>
                <div><strong className="text-sm">Documentos</strong><div className="mt-1 flex flex-col gap-1">{task.documentos?.map((doc) => <a key={doc.id} href={`${API_BASE_URL}/tasks/documents/${doc.id}/download`} className="text-xs text-blue-600 underline dark:text-blue-400">Descargar {doc.nombreArchivo}</a>) ?? <p className="text-xs text-zinc-500">Sin documentos.</p>}</div></div>
                <div className="sm:col-span-2"><strong className="text-sm">Historial inmutable</strong><div className="mt-1 flex flex-col gap-1">{task.historial?.map((event, index) => <p key={`${event.creadoEn}-${index}`} className="text-xs text-zinc-500">{new Date(event.creadoEn).toLocaleString()} · {event.accion} · {event.campo ?? ""}: {event.valorAntes ?? "—"} → {event.valorDespues ?? "—"}</p>) ?? <p className="text-xs text-zinc-500">Sin eventos.</p>}</div></div>
              </div>
            )}
          </article>
        ))}
        {tasks.length === 0 && <p className="rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">No tienes tareas asignadas.</p>}
      </div>
    </div>
  );
}
