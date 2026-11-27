# Trabajo de grado: Automatizando la gestión de usuarios para PYMEs

Este repositorio contiene una extensión de un proyecto marco más amplio: una aplicación web para apoyar la gestión de riesgos de ciberseguridad en pequeñas y medianas empresas. El proyecto marco ya incluía componentes de identificación de amenazas y vulnerabilidades, análisis de riesgos, selección de tratamientos, controles de seguridad y seguimiento de tareas.

**El foco de esta contribución de trabajo de grado es exclusivamente el RF-2: gestión de usuarios con roles diferenciados.** El propósito no es reemplazar ni volver a desarrollar el evaluador de riesgos existente, sino incorporar una estructura de identidades, permisos y relaciones entre cuentas, activos y tareas que permita a los demás componentes operar con responsabilidades explícitas.

## Contexto y alcance

La aplicación base está organizada en dos proyectos independientes:

- `back-end/`: API REST en NestJS y TypeScript. Contiene la lógica del sistema, los datos y las integraciones del proyecto marco, además de los servicios de autenticación, autorización, cuentas, sesiones, auditoría y accesos incorporados para RF-2.
- `front-end/`: aplicación web en Next.js, React y TypeScript. Contiene las pantallas del evaluador original y las vistas de administración y operación asociadas a los roles.

Los módulos de análisis de amenazas, vulnerabilidades y riesgos, así como los catálogos y las integraciones preexistentes, forman parte del proyecto marco y se conservan como base de integración. No son el objeto principal de esta contribución.

## Propósito de la gestión de usuarios

La gestión de roles separa las responsabilidades de la plataforma y aplica el principio de mínimo privilegio:

| Rol | Responsabilidad general |
|---|---|
| Administrador de configuración | Administración del inventario, trabajadores, información de empresa y cuentas administrativas autorizadas. |
| Administrador de seguridad | Administración de cuentas de responsables, política de seguridad, sesiones, auditoría y accesos a activos. |
| Administrador de riesgos | Gestión de riesgos y tareas, delegación de responsables y solicitud de accesos; no concede permisos sobre activos. |
| Usuario responsable | Ejecución y actualización de las tareas que le fueron asignadas, con acceso limitado al contexto autorizado. |

Los **trabajadores** son actores registrados en el inventario de la empresa y no adquieren una cuenta de plataforma automáticamente. El **Usuario responsable** sí es una cuenta de plataforma y recibe tareas mediante la aplicación.

El formulario público permite registrar más de una empresa en una misma instalación. Cada registro crea su propia empresa y su primera cuenta administrativa; se rechazan los nombres de empresa repetidos y los nombres de usuario que ya estén registrados en la instalación.

**Límite actual:** habilitar varios registros no significa que todos los datos del proyecto marco estén aislados por empresa. El inventario de activos en MongoDB y las tareas heredadas en SQLite todavía no tienen una partición completa por `companyId`; por ahora, el registro de varias empresas sirve para probar cuentas, pero no debe tratarse como un despliegue multiempresa aislado para datos reales.

## Qué incorpora esta contribución

En el backend se incorporan los componentes de autenticación y cuentas (`auth`), control de accesos por activo y solicitudes (`access`), representación de trabajadores (`employees`) y las verificaciones de permisos y delegación relacionadas con tareas (`tasks`). La autorización se aplica en el servidor mediante guards y controles a nivel de recurso.

En el frontend se incorporan o adaptan las vistas de cuentas, seguridad, accesos, tareas, tareas asignadas, perfil e información de empresa. La navegación presenta las opciones correspondientes al perfil autenticado. La interfaz no sustituye las verificaciones de autorización del backend.

La documentación original del evaluador de riesgos se conserva en los README de cada componente. La explicación técnica de RF-2, sus módulos y sus endpoints está integrada en esos mismos README; no se utiliza un documento separado de trazabilidad.

## Arquitectura y almacenamiento

- **Frontend:** Next.js 16, React 19, TypeScript y Tailwind CSS 4.
- **Backend:** Node.js 20 o superior, NestJS 11 y TypeScript.
- **MongoDB:** mantiene los datos preexistentes del proyecto marco, como activos, amenazas, vulnerabilidades y evaluaciones de riesgo.
- **SQLite con TypeORM:** se utiliza para tareas y para las entidades de gestión de usuarios incorporadas: empresas, cuentas, política, sesiones, auditoría, trabajadores, concesiones y solicitudes de acceso.
- **Ollama:** integración opcional del evaluador de riesgos existente; no es un requisito para la gestión básica de roles.

## Ejecución local

Se requiere Node.js 20 o superior, npm y una instancia de MongoDB. Git es necesario para la inicialización/sincronización de los datos CVE del proyecto marco. Inicia MongoDB antes del backend.

### 1. Backend

En una terminal, desde la raíz del repositorio:

```powershell
cd back-end
Copy-Item .env.example .env
npm ci
npm run start:dev
```

La API queda disponible en `http://localhost:5000` y su documentación Swagger en `http://localhost:5000/api`.

### 2. Frontend

En otra terminal, desde la raíz del repositorio:

```powershell
cd front-end
Copy-Item .env.example .env.local
npm ci
npm run dev
```

La aplicación web queda disponible en `http://localhost:3000`. El backend debe permanecer ejecutándose.

En Linux o macOS, se puede utilizar `cp` en lugar de `Copy-Item`. Los README de `back-end/` y `front-end/` contienen la documentación específica de cada componente, variables de entorno, inicialización de catálogos y comandos de verificación.

## Consideraciones de desarrollo y validación

No se deben versionar archivos `.env`, contraseñas, tokens ni claves de servicios externos. Para despliegues reales, la API y el frontend deben utilizar HTTPS y configurar sus orígenes y cookies para el entorno correspondiente.

La compilación y las pruebas funcionales deben ejecutarse en el entorno local con las dependencias y bases de datos configuradas. La revisión estática de la copia entregada no sustituye pruebas de integración que confirmen que cada rol puede ejecutar únicamente las acciones definidas para él.
