# Risk Assessment Back-End

NestJS REST API for cybersecurity risk assessment. Implements the OWASP Risk Rating Methodology combined with CVSS metrics and an optional AI layer (Ollama) for business impact scoring.

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js + NestJS 11 |
| Primary DB | MongoDB (assets, threats, vulnerabilities, risk assessments, questionnaires) |
| Secondary DB | SQLite via TypeORM (tasks, controls, patterns, OSA sync, mappings) |
| AI inference | Ollama (local LLM — `llama3.1:8b` or `llama3.2:3b`) |
| Validation | class-validator + class-transformer |
| Docs | Swagger UI at `/api` |

## Prerequisites

- **Node.js** ≥ 20
- **MongoDB** running on `localhost:27017` (or set `MONGODB_URI`)
- **Ollama** (optional — required only for AI-assisted impact scoring)

## Environment Variables

Copy `.env.example` to `.env` and adjust as needed:

```bash
cp .env.example .env
```

| Variable | Default | Description |
|---|---|---|
| `MONGODB_URI` | `mongodb://localhost/test` | MongoDB connection string |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama base URL |
| `OLLAMA_MODEL` | `llama3.1:8b` | Model used for AI impact scoring |
| `PORT` | `5000` | HTTP port |

## Setup

```bash
npm install
```

## Running the App

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```




## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
# Cómo correr el back-end

---

## 1. Requisitos

| Herramienta | Versión | Para qué |
|---|---|---|
| Node.js | v18+ | Correr el servidor |
| MongoDB | v6+ | Base de datos de amenazas |
| Ollama + `llama3.2:3b` | v0.22+ | Traducir controles |

---

## 2. Configuración inicial

Crear `.env` en la raíz del proyecto:

```env
OSA_API_KEY=TU_CLAVE_OSA
OLLAMA_URL=http://localhost:11434/api/generate
OLLAMA_MODEL=llama3.2:3b
```

Instalar dependencias:

```bash
npm install
```

---

## 3. Arrancar el servidor

```bash
# Desarrollo (reinicia solo al guardar cambios)
npm run start:dev

# Producción
npm run build && npm run start:prod
```

El servidor levanta en `http://localhost:5000`.

---

## 4. Cargar controles NIST

Requiere el archivo `src/controls/NIST_SP-800-53_rev5_catalog.json`.

```bash
node scripts/seed-nist-controls.js
```

Resultado esperado: `✅ Controles insertados/actualizados: 324`

---

## 5. Cargar patrones y controles OSA

Requiere `OSA_API_KEY` en el `.env` y el servidor corriendo.

```bash
# Ver estado actual
curl http://localhost:5000/osa-sync/status

# Lanzar sincronización
curl -X POST http://localhost:5000/osa-sync
```

---

## 6. Traducir controles al español

Requiere Ollama corriendo con el modelo descargado:

```bash
# Verificar que está activo y tiene el modelo
ollama list

# Si no está, descargarlo
ollama pull llama3.2:3b
```

```bash
# Traducir solo los que no tienen traducción aún
node scripts/translate-controls.js

# Forzar retraducción de todos
node scripts/translate-controls.js --force

# Probar con pocos controles primero
node scripts/translate-controls.js --limit 10
```

---

## 7. Flujo completo desde cero

```bash
# Terminal 1
mongod

# Terminal 2
ollama serve

# Terminal 3 — backend
npm install
npm run start:dev

# Terminal 4 — datos
node scripts/seed-nist-controls.js
node scripts/translate-controls.js
```

---

## 8. Correr las pruebas

```bash
npm test
```

Resultado esperado: **143 tests · 7 suites · 0 fallos**

### Qué prueba cada suite

#### `tasks.service.spec.ts`

| Grupo | Tests |
|---|---|
| `create()` | Llama a repo con el DTO · Crea sin `amenazaId` |
| `update()` | Retorna `null` si no existe · Registra `ESTADO_CAMBIADO` · No registra historial si el valor no cambia · Registra `TRATAMIENTO_CAMBIADO` · Registra `TAREA_EDITADA` · Múltiples campos = múltiples entradas · Usa `"sistema"` como autor por defecto · Usa el `userId` recibido |
| Notas | `createNote` null si tarea no existe · Crea nota asociada · Registra `NOTA_AÑADIDA` · `updateNote` null si no existe · Modifica y registra `NOTA_EDITADA` · `removeNote` elimina y registra `NOTA_ELIMINADA` · No registra historial si nota no existe · `findNotes` ordena DESC |
| Documentos | `uploadDocument` null si tarea no existe · Crea con nombre/url/tareaId · Registra `DOCUMENTO_AÑADIDO` · `updateDocument` null si no existe · Actualiza y registra `DOCUMENTO_EDITADO` · `removeDocument` elimina y registra `DOCUMENTO_ELIMINADO` · No registra historial si doc no existe · `findDocuments` ordena DESC |
| Historial | `findOne` incluye historial ordenado DESC · Enriquece controles desde DB · No consulta `controlRepo` si controles vacío · Extrae `grupo` y `descripcionGrupo` del último mapeo · Retorna `grupo=null` si no hay mapeo · Maneja JSON inválido sin explotar · Retorna `null` si tarea no existe · Historial no tiene `updatedAt` (inmutable) · El servicio no expone métodos de edición/borrado de historial |

#### `tasks.controller.spec.ts`

| Grupo | Tests |
|---|---|
| `create()` | Pasa DTO al servicio y retorna tarea creada |
| `findAll()` | Retorna array de tareas |
| `findWithTreatment()` | Solo tareas con tratamiento |
| `findWithoutTreatment()` | Solo tareas sin tratamiento |
| `findOne()` | Retorna tarea · Retorna `null` si no existe |
| `update()` | Pasa `id`, `dto` y `userId` del header |
| `remove()` | Llama con el `id` correcto |
| Notas | `createNote` pasa id/dto/userId · `findNotes` retorna notas · `updateNote` pasa notaId/texto/userId · `removeNote` pasa id y userId |
| Documentos | `uploadDocument` construye dto con nombre original y url generada · `findDocuments` retorna docs · `updateDocument` pasa docId/dto/userId · `removeDocument` pasa id y userId |

#### Otras suites

| Suite | Qué prueba |
|---|---|
| `clasificador.spec.ts` | Clasificador de amenazas por categorías y grupos |
| `likelihood-calculator.spec.ts` | Cálculo de probabilidad OWASP/CVSS |
| `impact-calculator.spec.ts` | Impacto técnico y de negocio |
| `severity-calculator.spec.ts` | Matriz de severidad |
| `business-factors-inferrer.spec.ts` | Inferencia de factores de negocio |
# Development (watch mode)
npm run start:dev

# Production
npm run build
npm run start:prod
```

The API will be available at `http://localhost:5000`.  
Swagger UI: `http://localhost:5000/api`

## Ollama (AI Integration)

AI is **optional**. Risk assessments fall back to rule-based impact scoring when Ollama is unavailable.

**Option A — local install:**

```bash
# Install from https://ollama.com, then:
ollama pull llama3.1:8b
```

**Option B — Docker:**

```bash
docker compose up -d
# The model is pulled automatically on first start
```

Check AI connectivity:
```
GET /risk-assessments/health/ai
```

## API Modules

| Prefix | Description |
|---|---|
| `/assets` | IT asset management (MongoDB) |
| `/threats` | Threat catalog (MongoDB, seeded on startup) |
| `/vulnerabilities` | CVE vulnerability catalog (MongoDB) |
| `/risk-assessments` | OWASP + CVSS risk calculation and storage |
| `/questionnaires` | Security questionnaires |
| `/cve-ingest` | CVE ingestion from NVD |
| `/tasks` | Remediation task tracking (SQLite) |
| `/controls` | NIST SP 800-53 controls (SQLite) |
| `/patterns` | Security patterns (SQLite) |
| `/mapping` | Threat-to-control mapping via Ollama |
| `/osa-sync` | OSA synchronization |
| `/scripts` | Seed and data-loading utilities |

### Key Risk Assessment Endpoints

```
POST /risk-assessments/calculate          # Calculate risk for an asset + threat + vulnerability
GET  /risk-assessments                    # List all assessments (paginated)
GET  /risk-assessments/simulate           # Simulate full company risk portfolio
GET  /risk-assessments/bulk-test          # Bulk test with random assets
GET  /risk-assessments/:id                # Get assessment by ID
GET  /risk-assessments/:id/trace          # Full traceability for an assessment
GET  /risk-assessments/severity/:level    # Filter by severity (Low/Medium/High/Critical)
POST /risk-assessments/recalculate/:id    # Recalculate an existing assessment
```

## Tests

```bash
# Unit tests
npm run test

# Unit tests (watch)
npm run test:watch

# E2E tests
npm run test:e2e

# Coverage report
npm run test:cov
```

## Data Seeding

Threats and vulnerabilities are seeded automatically on startup. To reload rules from the Excel file:

```
POST /scripts/load-rules
```

The source data files live in [data/](data/).

## CORS

Requests from `http://localhost:5000` and `http://localhost:5001` (front-end dev server) are allowed by default.


---

# Extensión de esta contribución: RF-2 — Gestión de usuarios y roles

El contenido anterior corresponde a la documentación que acompañaba al backend del proyecto marco. Se conserva porque describe componentes previos del evaluador de riesgos, sus integraciones, catálogos, datos y procedimientos de ejecución. La extensión que sigue documenta el componente desarrollado para esta contribución de tesis: la gestión de usuarios, roles, accesos y delegación.

## Propósito

El RF-2 establece una separación de responsabilidades dentro de la plataforma. El Administrador de configuración mantiene la información técnica y el inventario; el Administrador de seguridad gobierna las cuentas y los accesos; el Administrador de riesgos toma decisiones sobre los riesgos y delega tareas; y el Usuario responsable ejecuta las tareas que le asignaron. Esta separación busca aplicar el mínimo privilegio y mantener trazabilidad entre cuentas, activos y tareas.

Los trabajadores de la empresa se representan como actores del inventario (`employees`). No se convierten automáticamente en cuentas de acceso. El Usuario responsable es una cuenta de plataforma independiente.

## Componentes incorporados

| Módulo | Responsabilidad en RF-2 |
|---|---|
| `src/auth/` | Cuentas, roles, autenticación, sesiones, política de seguridad y auditoría. |
| `src/access/` | Concesiones de acceso a activos y solicitudes de acceso. |
| `src/employees/` | Registro de trabajadores como actores separados de las cuentas. |
| `src/tasks/` | Asociación de responsables, autorización por tarea, estados, cierre, cancelación e historial. |
| `src/assets/` | Inventario existente, consumido por los controles de acceso. |

La autenticación se implementa mediante `AuthGuard`; la autorización por perfil se define en `src/auth/roles.ts` y se aplica mediante `RolesGuard` y los decoradores de roles en los controladores. También se realizan verificaciones a nivel de recurso para limitar la consulta de tareas y activos.

### Almacenamiento

Las entidades de cuentas, empresa, política, sesiones, auditoría, trabajadores, concesiones y solicitudes se almacenan en SQLite mediante TypeORM. Los activos y los demás datos propios del proyecto marco conservan su almacenamiento existente en MongoDB. Las tareas y su historial continúan usando SQLite.

Las contraseñas se procesan con `scrypt` y una sal generada individualmente. Las sesiones se mantienen en el servidor; el navegador recibe una cookie `HttpOnly` con atributos `SameSite=Strict` y expiración por inactividad. En producción, la cookie agrega `Secure` cuando `NODE_ENV=production`; por ello, el despliegue debe utilizar HTTPS.

## Matriz resumida de responsabilidades

| Rol | Responsabilidad principal | Restricción central |
|---|---|---|
| Administrador de configuración | Cuentas administrativas autorizadas, inventario, trabajadores, empresa y catálogos. | No gobierna accesos a activos ni consulta riesgos, tratamientos o tareas. |
| Administrador de seguridad | Cuentas de responsables, política, sesiones globales, auditoría y accesos a activos. | No administra el inventario ni consulta o modifica riesgos y tareas. |
| Administrador de riesgos | Riesgos y tratamientos del proyecto marco, tareas, responsables y solicitudes de acceso. | No crea cuentas ni concede o retira accesos a activos. |
| Usuario responsable | Tareas asignadas, su avance y el contexto autorizado de esas tareas. | No consulta tareas ajenas ni crea, reasigna o elimina tareas. |

## Flujo entre tarea y acceso a un activo

1. El Administrador de riesgos crea una tarea y puede asociarla a un activo, un riesgo o un tratamiento.
2. Al asignarla a un Usuario responsable, el backend comprueba que la cuenta esté activa y que tenga acceso vigente al activo vinculado.
3. Si falta el acceso, el sistema registra una solicitud asociada con la tarea. La asignación queda pendiente de la decisión del Administrador de seguridad.
4. El Administrador de seguridad concede o rechaza la solicitud. La concesión de acceso queda registrada por separado de la tarea.
5. Cuando la tarea se cierra o cancela, se revoca el acceso temporal vinculado a esa tarea. Las concesiones e historial se conservan para trazabilidad.

## Endpoints principales de RF-2

| Función | Endpoint |
|---|---|
| Estado de registro, registro de empresas y autenticación | `GET /auth/initial-status`, `POST /auth/register`, `POST /auth/login`. El registro admite varias empresas; rechaza nombres de empresa duplicados y nombres de usuario ya utilizados en la instalación. |

El registro múltiple crea cuentas y políticas independientes por `companyId`, pero el inventario de activos heredado en MongoDB y las tareas existentes en SQLite aún no están particionados completamente por empresa. Esta posibilidad está habilitada para pruebas de cuentas y roles; no implica todavía aislamiento multiempresa de todos los datos del proyecto marco.
| Identidad y cierre de sesión | `GET /auth/me`, `POST /auth/logout` |
| Contraseña y sesiones propias | `POST /auth/password/change`, `GET /auth/sessions`, `POST /auth/sessions/:id/close` |
| Administración de cuentas | `GET /accounts`, `POST /accounts/admins`, `POST /accounts/responsibles`, `PATCH /accounts/:id` |
| Ciclo de vida de cuentas | `POST /accounts/:id/deactivate`, `/reactivate`, `/reset-password`, `/unlock` |
| Política, auditoría y sesiones globales | `GET/PATCH /security/policy`, `GET /security/audit`, `GET /security/sessions`, `POST /security/sessions/:id/close` |
| Información de empresa | `GET/PATCH /company` |
| Concesiones | `GET/POST /accesses`, `DELETE /accesses/:id` |
| Solicitudes | `POST /access-requests`, `GET /access-requests`, `PATCH /access-requests/:id/approve`, `PATCH /access-requests/:id/reject` |
| Consultas del Usuario responsable | `GET /accesses/me`, `GET /accesses/me/assets` |
| Tareas | `/tasks`, incluyendo asignación, estado, historial, notas, documentos, cierre y cancelación. |

La documentación interactiva de la API está disponible en `http://localhost:5000/api` cuando el servidor está ejecutándose.

## Requisitos y configuración para la versión con RF-2

Para esta versión se recomienda **Node.js 20 o superior**, npm y MongoDB. Git se requiere para la preparación/sincronización inicial de datos CVE. Ollama es opcional para la inferencia de impacto del motor existente.

Crear la configuración local:

```bash
cp .env.example .env
```

En Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Las variables utilizadas por la extensión incluyen `MONGODB_URI`, `PORT`, `FRONTEND_ORIGINS`, `TRUST_PROXY`, `SESSION_COOKIE_NAME` y, opcionalmente, `SESSION_COOKIE_DOMAIN`. Las variables `OLLAMA_URL` y `OLLAMA_MODEL` corresponden a la integración opcional del proyecto marco. `OSA_API_KEY` se configura únicamente si se utiliza la sincronización OSA que requiere esa credencial.

**No se deben guardar credenciales reales en el repositorio ni en los README.** El ejemplo literal de `OSA_API_KEY` que aparecía en la guía original se sustituyó por `TU_CLAVE_OSA`; configura la clave propia en el archivo `.env` local.

## Ejecución local

Desde esta carpeta (`back-end`), con MongoDB iniciado:

```bash
npm ci
npm run start:dev
```

En Windows PowerShell, luego de crear `.env` como se indicó arriba, los comandos son iguales. La API estará disponible en `http://localhost:5000` y Swagger en `http://localhost:5000/api`.

El primer inicio crea las tablas SQLite y ejecuta los procesos de inicialización de datos existentes. La preparación de CVE puede descargar un repositorio considerable; requiere Internet y Git, y puede hacer que el primer inicio tarde más que los siguientes.

El frontend se inicia en otra terminal desde `front-end/`; consultar su README para configurar `.env.local` y ejecutar `npm ci` y `npm run dev`.

## Comprobaciones recomendadas

```bash
npm run build
npm test
```

La guía original de este backend documenta suites y resultados de pruebas de la versión base. Sin embargo, la copia de código entregada para esta contribución no contiene los archivos de pruebas `*.spec.ts` mencionados en esa descripción. Por tanto, no se debe interpretar el resultado histórico indicado en la guía original como una ejecución comprobada sobre esta versión. Se deben ejecutar la compilación y las pruebas disponibles en el entorno de desarrollo y complementar la validación con pruebas funcionales por rol.

La implementación debe evaluarse frente a RF2.1–RF2.29 y RNF-2.1/RNF-2.2 del documento de tesis. La agrupación anterior de endpoints orienta la exploración; no reemplaza las pruebas que verifican tanto las acciones permitidas como las prohibidas para cada perfil.
