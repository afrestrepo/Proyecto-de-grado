"use client";

import { apiClient } from "@/lib/api-client";
import { Control, CreateControlPayload, CreatePatternPayload, Pattern } from "@/types/pattern";
import { useState, useCallback } from "react";

type BackendControl = Control & { supplementalGuidance?: string | null; patterns?: { id: string }[] };
type BackendPattern = Omit<Pattern, "name" | "whenToUse" | "whenNotToUse" | "controlsList"> & {
  title: string; indications?: string; contraIndications?: string; controls?: BackendControl[];
};

function normalizeControl(control: BackendControl): Control {
  return { ...control, complementaryGuidance: control.supplementalGuidance ?? control.complementaryGuidance, patternId: control.patternId ?? control.patterns?.[0]?.id ?? "" };
}
function normalizePattern(pattern: BackendPattern): Pattern {
  const controls = (pattern.controls ?? []).map(normalizeControl);
  return {
    ...pattern,
    name: pattern.title,
    whenToUse: pattern.indications ?? "",
    whenNotToUse: pattern.contraIndications ?? "",
    controlsList: controls,
    controlsCount: controls.length,
  };
}
function makeId(prefix: string) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`}`;
}

interface UsePatternReturn {
  patterns: Pattern[];
  loading: boolean;
  error: string | null;
  fetchPatterns: () => Promise<void>;
  createPattern: (payload: CreatePatternPayload) => Promise<Pattern>;
  createControl: (payload: CreateControlPayload) => Promise<Control>;
  getPatternControls: (patternId: string) => Promise<Control[]>;
  deletePattern: (patternId: string) => Promise<void>;
  deleteControl: (controlId: string) => Promise<void>;
}

export function usePattern(): UsePatternReturn {
  const [patterns, setPatterns] = useState<Pattern[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPatterns = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const raw = await apiClient<BackendPattern[]>("/patterns");
      setPatterns(raw.map(normalizePattern));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error consultando patrones"); setPatterns([]);
    } finally { setLoading(false); }
  }, []);

  const createPattern = useCallback(async (payload: CreatePatternPayload): Promise<Pattern> => {
    setLoading(true); setError(null);
    try {
      const slugBase = payload.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const slug = `${slugBase}-${Date.now().toString(36)}`;
      const result = await apiClient<BackendPattern>("/patterns", { method: "POST", body: JSON.stringify({
        id: makeId("pattern"), slug, title: payload.name, description: payload.description,
        keyControlAreas: payload.keyControlAreas, indications: payload.whenToUse,
        contraIndications: payload.whenNotToUse, typicalChallenges: payload.typicalChallenges,
        threatResistance: payload.threatResistance, assumptions: payload.assumptions,
        developmentAreas: payload.developmentAreas, status: "active",
      }) });
      const created = normalizePattern(result); setPatterns((items) => [...items, created]); return created;
    } catch (err) { const message = err instanceof Error ? err.message : "Error creando patrón"; setError(message); throw err; }
    finally { setLoading(false); }
  }, []);

  const createControl = useCallback(async (payload: CreateControlPayload): Promise<Control> => {
    setLoading(true); setError(null);
    try {
      const result = await apiClient<BackendControl>("/controls", { method: "POST", body: JSON.stringify({
        id: makeId("control"), name: payload.name, description: payload.description,
        supplementalGuidance: payload.complementaryGuidance, enhancements: payload.enhancements,
        patternId: payload.patternId,
      }) });
      const created = normalizeControl(result);
      setPatterns((items) => items.map((pattern) => pattern.id === payload.patternId ? { ...pattern, controlsList: [...(pattern.controlsList ?? []), created], controlsCount: (pattern.controlsCount ?? 0) + 1 } : pattern));
      return created;
    } catch (err) { const message = err instanceof Error ? err.message : "Error creando control"; setError(message); throw err; }
    finally { setLoading(false); }
  }, []);

  const getPatternControls = useCallback(async (patternId: string): Promise<Control[]> => {
    setLoading(true); setError(null);
    try { const controls = await apiClient<BackendControl[]>(`/controls?patternId=${encodeURIComponent(patternId)}`); return controls.map(normalizeControl); }
    catch (err) { setError(err instanceof Error ? err.message : "Error consultando controles"); return []; }
    finally { setLoading(false); }
  }, []);

  const deletePattern = useCallback(async (patternId: string) => {
    setLoading(true); setError(null);
    try { await apiClient(`/patterns/${encodeURIComponent(patternId)}`, { method: "DELETE" }); setPatterns((items) => items.filter((pattern) => pattern.id !== patternId)); }
    catch (err) { setError(err instanceof Error ? err.message : "Error eliminando patrón"); throw err; }
    finally { setLoading(false); }
  }, []);

  const deleteControl = useCallback(async (controlId: string) => {
    setLoading(true); setError(null);
    try { await apiClient(`/controls/${encodeURIComponent(controlId)}`, { method: "DELETE" }); setPatterns((items) => items.map((pattern) => { const controls = (pattern.controlsList ?? []).filter((control) => control.id !== controlId); return { ...pattern, controlsList: controls, controlsCount: controls.length }; })); }
    catch (err) { setError(err instanceof Error ? err.message : "Error eliminando control"); throw err; }
    finally { setLoading(false); }
  }, []);

  return { patterns, loading, error, fetchPatterns, createPattern, createControl, getPatternControls, deletePattern, deleteControl };
}
