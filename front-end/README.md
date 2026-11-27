# Evaluador de Riesgos — PYMEs

Front-end del sistema de evaluación de riesgos de seguridad de la información para pequeñas y medianas empresas.

## Stack tecnológico

| Tecnología | Versión |
|---|---|
| Next.js (App Router) | 16 |
| React | 19 |
| TypeScript | 5 |
| Tailwind CSS | 4 |

El backend es un servicio separado; las rutas de `app/api/` actúan como proxy.

## Requisitos funcionales implementados

El proyecto implementa 4 de los 9 requisitos funcionales definidos, presentados como un **stepper** (asistente por pasos) dentro de cada evaluación:

| Paso | RF | Descripción |
|---|---|---|
| 1 — Identificación | RF-3 | Registro y clasificación de vulnerabilidades |
| 2 — Análisis | RF-4 | Cálculo de probabilidad e impacto (OWASP) |
| 3 — Tratamiento | RF-6 | Selección de estrategia: mitigar, evadir, transferir o aceptar |
| 4 — Seguimiento | RF-8 | Gestión del ciclo de vida de tareas derivadas |

Los requisitos restantes (RF-1, RF-2, RF-5, RF-7, RF-9) tienen rutas placeholder reservadas.

## Estructura del proyecto

```
├── app/
│   ├── layout.tsx                  # Layout raíz (fuentes, metadata)
│   ├── page.tsx                    # Redirige a /evaluation
│   ├── globals.css                 # Tailwind v4 + variables globales
│   │
│   ├── (auth)/                     # Grupo de rutas de autenticación
│   │   ├── layout.tsx              # Layout centrado sin sidebar
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   │
│   ├── (dashboard)/                # Grupo de rutas principales
│   │   ├── layout.tsx              # Layout con Sidebar + Navbar
│   │   ├── page.tsx                # Dashboard
│   │   │
│   │   ├── evaluation/
│   │   │   ├── layout.tsx          # Layout de sección
│   │   │   ├── page.tsx            # Listado de evaluaciones
│   │   │   ├── new/page.tsx        # Crear nueva evaluación
│   │   │   └── [evaluationId]/
│   │   │       ├── layout.tsx      # Layout con StepperNav
│   │   │       ├── page.tsx        # Redirige al paso 1
│   │   │       ├── identification/ # Paso 1 — RF-3
│   │   │       ├── analysis/       # Paso 2 — RF-4
│   │   │       ├── treatment/      # Paso 3 — RF-6
│   │   │       └── tracking/       # Paso 4 — RF-8
│   │   │
│   │   ├── company/                # Placeholder RF-1
│   │   ├── users/                  # Placeholder RF-2
│   │   ├── matrix/                 # Placeholder RF-5
│   │   ├── controls/               # Placeholder RF-7
│   │   └── posture/                # Placeholder RF-9
│   │
│   └── api/                        # Route handlers (proxy al backend)
│       ├── auth/route.ts
│       ├── vulnerabilities/route.ts
│       ├── risks/route.ts
│       ├── treatments/route.ts
│       └── tasks/route.ts
│
├── components/
│   ├── ui/                         # Primitivos reutilizables (Tailwind puro)
│   │   ├── button.tsx
│   │   ├── input.tsx
│   │   ├── select.tsx
│   │   ├── textarea.tsx
│   │   ├── card.tsx
│   │   ├── modal.tsx
│   │   ├── badge.tsx
│   │   ├── table.tsx
│   │   ├── stepper.tsx
│   │   └── spinner.tsx
│   │
│   ├── layout/                     # Componentes de estructura
│   │   ├── sidebar.tsx
│   │   ├── navbar.tsx
│   │   └── stepper-nav.tsx
│   │
│   └── evaluation/                 # Componentes de dominio por RF
│       ├── vulnerability-list.tsx
│       ├── vulnerability-detail.tsx
│       ├── risk-calculator.tsx
│       ├── risk-summary.tsx
│       ├── treatment-selector.tsx
│       ├── action-list.tsx
│       ├── task-card.tsx
│       ├── task-timeline.tsx
│       └── task-assignment.tsx
│
├── types/                          # Interfaces TypeScript
│   ├── api.ts                      # ApiResponse, ApiError, PaginatedResponse
│   ├── vulnerability.ts            # Vulnerabilidad
│   ├── risk.ts                     # Riesgo, NivelRiesgo, factores OWASP
│   ├── treatment.ts                # Tratamiento, Accion, EstadoAccion
│   ├── task.ts                     # Tarea, EstadoTarea, PrioridadTarea
│   ├── user.ts                     # Usuario, RolUsuario
│   └── company.ts                  # Empresa, ActivoInformacion
│
├── lib/
│   ├── api-client.ts               # Wrapper fetch genérico tipado
│   ├── constants.ts                # STEPPER_STEPS, TREATMENT_OPTIONS
│   └── utils.ts                    # cn() — merge de clases con clsx
│
├── hooks/
│   ├── use-evaluation.ts           # Lógica de evaluación
│   ├── use-stepper.ts              # Navegación entre pasos
│   └── use-api.ts                  # Fetch con estado de carga/error
│
├── context/
│   └── evaluation-context.tsx      # EvaluationProvider + useEvaluationContext
│
└── proxy.ts                        # Proxy de peticiones (Next.js 16)
```

## Convenciones

- **Carpetas y archivos** en inglés.
- **Texto visible al usuario** (labels, mensajes, tooltips) en español.
- Estilos con **Tailwind puro** — sin librerías de componentes externas.
- Alias de importación: `@/*` → raíz del proyecto.

## Inicio rápido

```bash
# Instalar dependencias
npm install

# Ejecutar en desarrollo
npm run dev
```

Abrir [http://localhost:3000](http://localhost:3000) en el navegador.

## Variables de entorno

| Variable | Descripción |
|---|---|
| `NEXT_PUBLIC_API_URL` | URL base del backend (ej. `http://localhost:5000/api`) |


---

# Actualización de esta contribución: RF-2 — Gestión de usuarios y roles

El contenido anterior documenta la estructura y las funcionalidades del frontend del proyecto marco en su versión base. Esta contribución incorpora el componente de gestión de usuarios y roles (RF-2), sin reemplazar la documentación de las funcionalidades de evaluación de riesgos que ya existían.

## Propósito de los cambios

El RF-2 define quién puede utilizar cada parte de la plataforma y sobre qué activos puede actuar. La interfaz presenta las opciones correspondientes a cada perfil y facilita la administración de cuentas, la revisión de accesos y la ejecución de tareas delegadas. La autorización efectiva se verifica en el backend; ocultar una opción del menú no constituye por sí solo una medida de seguridad.

## Vistas incorporadas o adaptadas para RF-2

| Ruta de la aplicación | Uso principal |
|---|---|
| `/login` y `/register` | Acceso y registro de empresas. El formulario permite registrar empresas adicionales y presenta los conflictos de nombre de empresa o nombre de usuario devueltos por la API. |
| `/change-password` | Cambio de contraseña, incluido el cambio obligatorio cuando corresponde. |
| `/users` | Consulta y administración de cuentas según el rol autorizado. |
| `/security` | Consulta de política, sesiones y auditoría; edición de política por el Administrador de seguridad. |
| `/accesses` | Consulta de accesos, solicitudes y concesiones según el rol. |
| `/tasks` | Gestión y seguimiento de tareas por el Administrador de riesgos. |
| `/my-tasks` | Consulta y actualización de tareas asignadas al Usuario responsable. |
| `/profile` | Información y acciones de la cuenta propia. |
| `/company` | Consulta de la información de la empresa. |
| `/inventory` | Interfaz de inventario para los perfiles autorizados. |

El componente `components/layout/sidebar.tsx` adapta la navegación a los roles de la cuenta. Las páginas consumen los endpoints de NestJS mediante `lib/api-client.ts` y los Route Handlers existentes en `app/api/` cuando corresponde.

## Perfiles contemplados

- **Administrador de configuración:** administra las cuentas administrativas permitidas, el inventario y la información de la empresa, además de las funciones de catálogos previstas para este perfil.
- **Administrador de seguridad:** administra cuentas de Usuario responsable, política, sesiones, auditoría y permisos de acceso a activos.
- **Administrador de riesgos:** consulta el inventario, trabaja con los riesgos y tareas existentes, delega tareas y solicita accesos; no concede directamente permisos sobre activos.
- **Usuario responsable:** consulta sus tareas y la información asociada a ellas, dentro de los permisos vigentes.

Los trabajadores registrados en el inventario son actores de la empresa y no reciben una cuenta de plataforma por el hecho de estar registrados. El Usuario responsable, en cambio, sí es una cuenta de plataforma.

## Configuración y ejecución

La configuración del frontend se conserva mediante `.env.example`. Para desarrollo local:

```bash
# Desde front-end/
cp .env.example .env.local
npm ci
npm run dev
```

En Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
npm ci
npm run dev
```

La variable `NEXT_PUBLIC_API_URL` debe apuntar a la API NestJS, normalmente `http://localhost:5000`. El backend debe estar iniciado antes de probar las funciones que requieren datos o autenticación.

Para verificar la compilación del frontend:

```bash
npm run build
```

## Alcance y validación

La contribución de este trabajo se concentra en RF-2. Los pasos de identificación, análisis y tratamiento de riesgos descritos en la primera parte de este README corresponden al proyecto marco y no se presentan como desarrollos propios de esta contribución.

La existencia de una vista no demuestra por sí sola que todos sus casos de uso estén terminados. La validación final debe comprobar tanto las operaciones permitidas como los intentos de acceso no autorizado para cada rol. En la copia entregada, la compilación y las pruebas funcionales del frontend aún deben ejecutarse en el entorno local del proyecto.
