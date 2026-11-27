"use client";

import { FormEvent, useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";

type Company = { id: string; name: string; nit?: string | null; address?: string | null; phone?: string | null };
type Me = { roles: string[] };

export default function EmpresaPage() {
  const [company, setCompany] = useState<Company | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const canEdit = !!me?.roles.includes("ADMINISTRADOR_CONFIGURACION");

  useEffect(() => {
    Promise.all([apiClient<Company>("/company"), apiClient<Me>("/auth/me")])
      .then(([data, user]) => { setCompany(data); setMe(user); })
      .catch((err) => setError(err instanceof Error ? err.message : "No fue posible cargar la empresa."));
  }, []);

  function setField(key: keyof Company, value: string) {
    setCompany((current) => current ? { ...current, [key]: value } : current);
  }

  async function save(event: FormEvent) {
    event.preventDefault(); if (!company) return;
    setError(""); setMessage(""); setSaving(true);
    try {
      const updated = await apiClient<Company>("/company", { method: "PATCH", body: JSON.stringify({ name: company.name, nit: company.nit || null, address: company.address || null, phone: company.phone || null }) });
      setCompany(updated); setMessage("Información de la empresa actualizada.");
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible guardar la información."); }
    finally { setSaving(false); }
  }

  return <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
    <header><h1 className="text-2xl font-bold">Información de la empresa</h1><p className="mt-1 text-sm text-zinc-500">Información compartida con los roles autorizados. Solo el Administrador de configuración puede editarla.</p></header>
    {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
    {message && <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">{message}</p>}
    {company && <form onSubmit={save} className="grid gap-4 rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
      <label className="text-sm">Nombre de la empresa<input required maxLength={120} disabled={!canEdit} value={company.name ?? ""} onChange={(e) => setField("name", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 disabled:opacity-60 dark:border-zinc-700" /></label>
      <label className="text-sm">NIT<input maxLength={40} disabled={!canEdit} value={company.nit ?? ""} onChange={(e) => setField("nit", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 disabled:opacity-60 dark:border-zinc-700" /></label>
      <label className="text-sm">Dirección<input maxLength={200} disabled={!canEdit} value={company.address ?? ""} onChange={(e) => setField("address", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 disabled:opacity-60 dark:border-zinc-700" /></label>
      <label className="text-sm">Teléfono<input maxLength={40} disabled={!canEdit} value={company.phone ?? ""} onChange={(e) => setField("phone", e.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 disabled:opacity-60 dark:border-zinc-700" /></label>
      {canEdit && <div><button disabled={saving} className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900">{saving ? "Guardando…" : "Guardar cambios"}</button></div>}
    </form>}
  </div>;
}
