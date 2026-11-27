"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { apiClient } from "@/lib/api-client";

type Me = { fullName: string; roles: string[]; forcePasswordChange: boolean };
type NavItem = { href: string; label: string; icon: string };

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    apiClient<Me>("/auth/me").then((user) => {
      setMe(user);
      if (user.forcePasswordChange) router.replace("/change-password");
    }).catch(() => router.replace("/login")).finally(() => setReady(true));
  }, [router]);

  const sections = useMemo(() => {
    const roles = me?.roles ?? [];
    const has = (...items: string[]) => items.some((item) => roles.includes(item));
    const result: { label: string; items: NavItem[] }[] = [];
    if (has("ADMINISTRADOR_RIESGOS")) result.push({ label: "Riesgos", items: [
      { href: "/", label: "Dashboard", icon: "📊" },
      { href: "/evaluation", label: "Evaluaciones", icon: "📋" },
      { href: "/tasks", label: "Tareas", icon: "✅" },
      { href: "/inventory", label: "Inventario", icon: "💻" },
      { href: "/matrix", label: "Matriz de riesgos", icon: "🔢" },
      { href: "/posture", label: "Postura de seguridad", icon: "📈" },
      { href: "/patterns", label: "Catálogo de patrones", icon: "🎯" },
      { href: "/controls", label: "Catálogo de controles", icon: "🛡️" },
      { href: "/vulnerabilities", label: "Vulnerabilidades conocidas", icon: "🧬" },
      { href: "/accesses", label: "Solicitudes de acceso", icon: "🔑" },
      { href: "/company", label: "Información de la empresa", icon: "🏢" },
    ] });
    if (has("ADMINISTRADOR_CONFIGURACION")) result.push({ label: "Configuración", items: [
      { href: "/company", label: "Empresa", icon: "🏢" },
      { href: "/users", label: "Cuentas administrativas", icon: "👥" },
      { href: "/inventory", label: "Inventario", icon: "💻" },
      { href: "/patterns", label: "Patrones", icon: "🎯" },
      { href: "/controls", label: "Controles", icon: "🛡️" },
      { href: "/vulnerabilities", label: "Vulnerabilidades CVE", icon: "🧬" },
      { href: "/security", label: "Consultar política de seguridad", icon: "🔐" },
    ] });
    if (has("ADMINISTRADOR_SEGURIDAD")) result.push({ label: "Seguridad", items: [
      { href: "/users", label: "Cuentas", icon: "👥" },
      { href: "/security", label: "Política, sesiones y auditoría", icon: "🔐" },
      { href: "/accesses", label: "Accesos a activos", icon: "🔑" },
      { href: "/company", label: "Información de la empresa", icon: "🏢" },
    ] });
    if (has("USUARIO_RESPONSABLE")) result.push({ label: "Ejecución", items: [
      { href: "/my-tasks", label: "Mis tareas", icon: "📝" },
      { href: "/accesses", label: "Mis accesos", icon: "🔑" },
      { href: "/company", label: "Información de la empresa", icon: "🏢" },
    ] });
    result.push({ label: "Cuenta", items: [{ href: "/profile", label: "Mi cuenta y sesiones", icon: "👤" }] });
    return result;
  }, [me]);

  async function logout() {
    try { await apiClient("/auth/logout", { method: "POST", body: JSON.stringify({}) }); }
    finally { router.replace("/login"); router.refresh(); }
  }

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex h-14 items-center border-b border-zinc-200 px-4 dark:border-zinc-800"><Link href="/" className="flex items-center gap-2 font-semibold"><span className="text-xl">🔒</span><span>Riesgos PYMEs</span></Link></div>
      <div className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800"><p className="truncate text-sm font-medium">{me?.fullName ?? (ready ? "Cuenta" : "Cargando…")}</p><p className="text-xs text-zinc-500">{me?.roles?.map((role) => role.replaceAll("_", " ")).join(" · ")}</p></div>
      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
        {sections.map((section) => <div key={section.label}><p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">{section.label}</p><ul className="flex flex-col gap-1">{section.items.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return <li key={item.href}><Link href={item.href} className={cn("flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium transition-colors", active ? "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-100")}><span>{item.icon}</span>{item.label}</Link></li>;
        })}</ul></div>)}
      </nav>
      <div className="border-t border-zinc-200 p-4 dark:border-zinc-800"><button onClick={logout} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/50"><span>🚪</span>Cerrar sesión</button></div>
    </aside>
  );
}
