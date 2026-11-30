# Documento de Estado Global (Global State Document)

> **Única Fuente de Verdad (SSOT)**: Todos los agentes leen y sincronizan su estado a través del `orchestrator-agent` en este documento para garantizar consistencia arquitectónica, trazabilidad de tareas y evitar pérdida de contexto.

---

## 1. Metadatos del Proyecto

- **Proyecto**: BASETRACK APP
- **Descripción**: Plataforma industrial web/PWA para control, bitácora y monitoreo operacional en tiempo real de planta minera (bombas slurry, ciclones, presa de relaves, cambio de guardia 8x8, cuadrilla, mantenimiento CMMS, camionetas 4x4, flowsheet P&ID y administración).
- **Estado Actual**: `PRODUCTION_READY` <!-- INITIALIZATION | IN_PROGRESS | IN_REVIEW | PRODUCTION_READY -->
- **Fase Actual**: `FASE 2: Estabilización, Gobierno SKILL MAESTRO y Evolución Operativa (CERRADA)`
- **Última Actualización**: `2026-11-30`
- **Iteraciones Críticas Acumuladas**: `0 / 3`

---

## 2. Stack Tecnológico y Arquitectura

- **Frontend**: Angular 22 (`@angular/core` ^22.1.0, TypeScript ~6.0.2, Standalone Components, Signals, Router, PWA/Service Worker v11, `jspdf`, `html2canvas`, `xlsx`).
- **Backend**: Node.js 22 + Express 4.21 (`server/package.json`, TypeScript 5.7 ESM) + WebSockets nativos (`ws` ^8.22.0 en `/ws`) + `web-push` VAPID.
- **Persistencia**: SQLite nativo (`node:sqlite` `DatabaseSync` en modo WAL, `server/src/database/db.ts`) + almacenamiento escalonado en cliente (`localStorage` ventana rápida + `IndexedDB` histórico y cola offline).
- **Autenticación**: JWT Bearer (`jsonwebtoken`), hash con `bcryptjs`, RBAC híbrido (`ADMIN`, `SUPERVISOR`, `OPERATOR`/`OPERADOR`, `MAINTENANCE`) con matriz en BD (`role_permissions`) y excepciones por usuario (`user_permission_overrides`).
- **Infraestructura & Despliegue**: Docker multi-stage (`Dockerfile`, `docker-compose.yml` con volumen `./data`), Vercel SPA + proxy `/api` (`vercel.json`), Render Cloud (`render.yaml`), GitHub Actions CI (`.github/workflows/ci.yml` ejecutando `npm run verify`) y `keepalive.yml`.
- **Convenciones de Stack**: Alineado a `stack-angular-express-postgres` adaptado a **SQLite nativo (`node:sqlite` WAL)** + memoria especializada `basetrack-brain`.

---

## 3. Matriz de Agentes y Responsabilidades

| Agente | Rol Principal | Skill Asociada |
| :--- | :--- | :--- |
| **Orchestrator** | Coordinación, backlog, SSOT y control anti-deadlocks | `orchestrator-agent` |
| **Brain / Memoria** | ADRs, gotchas, mapa de datos y protocolo Read-Before-Write | `basetrack-brain` |
| **Frontend & UI** | Vistas Angular 22, Signals, PWA, reportes PDF A4 y UX móvil | `frontend-agent` |
| **Backend & Data** | APIs REST Express, auth/RBAC, lógica servidor y SQLite | `backend-agent` |
| **Tailings & Dam** | Normativa GISTM / D.S. 024-2016-EM, ciclones, presa y agua | `tailings-engineering-agent` |
| **Telemetry & Sync** | WebSockets `/ws`, `BroadcastChannel`, IndexedDB y `skipBroadcast` | `telemetry-sync-agent` |
| **DevOps & Infra** | Docker, Render/Vercel, red LAN de faena, CI y backups `VACUUM INTO` | `devops-agent` / `devops-cloud-agent` |
| **QA & Security** | Suite `server/tests/api.test.ts`, auditoría OWASP y poder de veto | `qa-security-agent` |

---

## 4. Contratos de Integración Activos (APIs y DTOs)

> Referencia de implementación en [`server/src/routes/index.ts`](file:///Users/klismanvizcarra/Desktop/PROYECTOS/BASETRACK%20APP/server/src/routes/index.ts) y [`DATA_MAP.md`](file:///Users/klismanvizcarra/Desktop/PROYECTOS/BASETRACK%20APP/.agents/brain/DATA_MAP.md).

### 4.1 Salud y Autenticación
- `GET /api/health` (público): Estado del servidor, timestamp y modo SQLite WAL.
- `POST /api/auth/login` (público, rate-limited 20/5m): Autenticación por `username` o DNI oficial; retorna `{ token, user }`.
- `GET /api/auth/me` & `GET /api/auth/permissions` (`authenticateToken`): Perfil activo y matriz efectiva de permisos del usuario.

### 4.2 Operación de Planta y Planilla Maestra
- `GET|POST /api/dashboard/master-sheet`: Lectura y persistencia por lotes de la Planilla Maestra de Presa & Relaves (`CAN_RECORD_DATA` para escritura).
- `GET|POST /api/pumps/operational-sheet`, `POST /api/pumps/shift-closure`, `GET /api/pumps/shift-history`: Planilla diaria de 24 bombas (Sentina, Intermedia, Torre 5) y cierres de turno congelados.
- `GET|POST|PUT|DELETE /api/cyclones/station-samples`: Muestras horarias de 1ra y 2da estación de ciclones (`% sólidos` y `% malla -200`).
- `GET|POST /api/tailings`: Monitoreo de descarga, borde libre, piezómetros y turbidez en Torre 5.
- `GET|POST|PATCH /api/shift-handover` & `/accept`: Bitácora de relevo 8x8 con dotación de cuadrilla, OTs activas, timeline y doble conformidad.

### 4.3 Mantenimiento, Flota, Cuadrilla y Telemetría
- `GET|POST|PATCH|DELETE /api/maintenance`: Ciclo cerrado CMMS (`PENDING` → `IN_PROGRESS` → `RESOLVED` → `CLOSED`), vinculado a bloqueo/desbloqueo de bombas.
- `GET|POST|PUT|PATCH|DELETE /api/vehicles` & `GET|POST /api/vehicles/checklists`: Padrón dinámico de camionetas 4x4 e inspección pre-uso (26 puntos D.S. 024-2016-EM).
- `GET|POST|PUT|DELETE /api/crew/*` & `/api/admin/supervisor-operators/*`: Nómina oficial de 36 colaboradores (4 guardias G1–G4) y asignación de 8 puestos.
- `POST /api/sync/push`, `GET /api/sync/pull` & `WS /ws`: Replicación multi-dispositivo autenticada por JWT y difusión en tiempo real (< 20ms).

---

## 5. Tablero de Tareas Activas

> Historial de fases previas (`TASK-000` a `TASK-110`, 108 tareas `DONE`) archivado en [`.agents/archive/phase-1-foundation.md`](file:///Users/klismanvizcarra/Desktop/PROYECTOS/BASETRACK%20APP/.agents/archive/phase-1-foundation.md).

| ID Tarea | Descripción | Asignado a | Estado | Iteración QA | Criterios de Aceptación |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `TASK-159` | Release v1.1.0 (Almacen EPP, Ciclones, Observabilidad y Alertas Predictivas) | devops-cloud-agent | `DONE` | `0/3` | CHANGELOG.md y package.json 1.1.0; tag v1.1.0 publicado; push a origin/main; prueba de humo /api/health OK |
| `TASK-160` | Seleccion individual/multiple de eventos con reporte completo y absolucion en un solo PDF | frontend-agent | `DONE` | `0/3` | Seleccion por evento, vista previa/PDF completo con reporte y problema absuelto, paginacion limpia sin cortes, npm run verify OK |
| `TASK-161` | Habilitar creacion de nuevos usuarios con selector de tipo/rol en Administracion | backend-agent | `DONE` | `0/3` | POST /api/admin/users habilitado para ADMIN con validacion de rol/duplicados, modal Nuevo Usuario en Admin con selector de tipo de usuario, npm run verify OK |
| `TASK-162` | Release v1.2.0 (Eventos completos en PDF y creacion de usuarios en Administracion) | devops-cloud-agent | `DONE` | `0/3` | CHANGELOG.md y package.json 1.2.0; tag v1.2.0 publicado; push a origin/main; prueba de humo /api/health OK |

> **Estados Válidos**: `BACKLOG` | `TODO` | `IN_PROGRESS` | `IN_REVIEW_QA` | `AWAITING_HUMAN_APPROVAL` | `BLOCKED` | `DONE`

---

## 6. Historial de Decisiones de Arquitectura (ADR)

> Detalle completo y consecuencias operativas en [`.agents/brain/ADR_REGISTRY.md`](file:///Users/klismanvizcarra/Desktop/PROYECTOS/BASETRACK%20APP/.agents/brain/ADR_REGISTRY.md).

| Fecha | Decisión | Justificación | Estado |
| :--- | :--- | :--- | :--- |
| `2026-09-27` | `ADR-001` Régimen Minero 8x8 y Roster Cíclico de 16 Días | Determinismo de guardias `G1`–`G4` (4D + 4N x 8 descanso) en `roster.util.ts` | `APROBADO` |
| `2026-09-29` | `ADR-002` Huso Horario UTC-5 y Fecha Operacional de Turno Noche | Evitar salto de fecha a las 19:00 Lima (`getCurrentActiveShift()`) | `APROBADO` |
| `2026-09-17` | `ADR-003` Persistencia Híbrida Offline-First (LocalStore + IndexedDB + SQLite) | Continuidad operativa en faena sin cobertura WiFi/4G | `APROBADO` |
| `2026-10-09` | `ADR-004` Prevención de Tormentas de Eventos (`skipBroadcast`) | Evitar bucles ping-pong entre `BroadcastChannel` y almacenamiento | `APROBADO` |
| `2026-10-09` | `ADR-005` Promedios Metalúrgicos Sin Distorsión por Ceros | Promediar solo muestras con `valor > 0` en ciclones | `APROBADO` |
| `2026-10-01` | `ADR-006` Clean Slate, Admin Raíz Exclusivo (`Marckv`) y Nómina de 36 | Seguridad y eliminación de cuentas/datos sintéticos | `APROBADO` |
| `2026-10-02` | `ADR-007` Calibración Centralizada de Metas (`plant_parameters`) | Metas operativas editables sin desplegar código | `APROBADO` |
| `2026-10-09` | `ADR-008` Contenedorización Multi-Stage Unificada (Docker + SQLite WAL) | Despliegue en 1 puerto en servidores locales LAN de planta | `APROBADO` |
| `2026-10-09` | `ADR-009` Telemetría WebSocket Bi-Direccional (`/ws`) < 20ms | Reemplazar polling HTTP de 6s con push en tiempo real | `APROBADO` |
| `2026-10-11` | `ADR-010` Jerarquía Multi-Agente y Regla Anti-Deadlocks (3 Iteraciones) | Gobierno de especialistas y poder de veto de QA | `APROBADO` |
| `2026-10-11` | `ADR-011` Estándares de Relaves GISTM & D.S. 024-2016-EM | Control de arenas (% -200M <= 18-20%), borde libre y piezómetros | `APROBADO` |
| `2026-10-14` | `ADR-012` Flujo Cerrado Bombas ⇄ Mantenimiento con Pase Operativo | Bloqueo LOTO obligatorio ante fallas y liberación exclusiva de CMMS | `APROBADO` |
| `2026-10-11` | `ADR-013` Padrón Dinámico de Camionetas 4x4 (`vehicles`) | Altas/bajas lógicas y actualización de placas en cascada | `APROBADO` |
| `2026-10-12` | `ADR-014` Carga Instantánea, Enrutamiento LAN y Keep-Alive Cloud | Evitar cold starts en Render y latencia en redes `192.168.x.x` | `APROBADO` |
| `2026-10-12` | `ADR-015` Erradicación de Tormenta DOM (`basetrack_cloud_sync`) | Separar mutaciones locales de eventos remotos y tope de lote | `APROBADO` |
| `2026-10-16` | `ADR-016` Auto-Actualización en Vivo Vercel (`version.json` + SW + WS) | Propagación instantánea de nuevos despliegues a pantallas de planta | `APROBADO` |
| `2026-10-21` | `ADR-017` Tiered Storage e IndexedDB para Planilla Maestra | Evitar `QuotaExceededError` manteniendo 1,487 días en IndexedDB | `APROBADO` |

---

## 7. Registro Cronológico de Entregables e Hitos

| Fecha | Agente Emisor | Agente Receptor | Tarea | Resumen del Hito |
| :--- | :--- | :--- | :--- | :--- |
| `2026-11-26` | `orchestrator-agent` | `Equipo` | `ADOPCIÓN` | Integración de SKILL MAESTRO v2.1.0 (`--adopt --stack angular`), alineación de SSOT, `AGENTS.md §8` y cerebro |
| `2026-10-21` | `Equipo` | `orchestrator-agent` | `TASK-122` | Tiered Storage en Master Sheet (IndexedDB 1,487 días + localStorage 60 días) y 49/49 tests |
| `2026-10-19` | `Equipo` | `orchestrator-agent` | `TASK-119` | Calibración de supervisores cruzados en Relevo de Guardia y fallback Sala de Control |
| `2026-10-18` | `Equipo` | `orchestrator-agent` | `TASK-118` | Web Push VAPID + Service Worker v11 para alertas de bombas, relevo y mantenimiento |
| `2026-10-16` | `frontend-agent` | `orchestrator-agent` | `TASK-112` | Optimización de Mi Perfil: selector de foto <45KB, asistente de clave y monitor WS en vivo |
| `2026-10-16` | `frontend-agent` | `orchestrator-agent` | `TASK-111` | Visor Multi-Lámina P&ID Ultra-HD (4 láminas, buscador transversal fly-to y radar PiP) |
| `2026-11-26` | qa-security-agent | orchestrator-agent | `TASK-123` | Suite Vitest de 23 tests en 6 archivos integrada en npm run verify con 0 errores. Comandos: `npm run verify` |
| `2026-11-26` | orchestrator-agent | orchestrator-agent | `TASK-123` | Aprobada por QA -> DONE. Sin lección: Suite Vitest implementada y verificada sin rechazos. |
| `2026-11-26` | devops-agent | orchestrator-agent | `TASK-124` | ESLint flat config y backend typecheck integrados en verify y CI. Comandos: `npm run verify` |
| `2026-11-26` | orchestrator-agent | orchestrator-agent | `TASK-124` | Aprobada por QA -> DONE. Sin lección: Configuracion de lint y typecheck aprobada sin rechazos. |
| `2026-11-26` | backend-agent | orchestrator-agent | `TASK-125` | contracts.json con 22 endpoints críticos validado. Comandos: `./.agents/scripts/task.sh contracts validate` |
| `2026-11-26` | orchestrator-agent | orchestrator-agent | `TASK-125` | Aprobada por QA -> DONE. Sin lección: Contratos validados sin rechazos. |
| `2026-11-26` | Equipo | orchestrator-agent | `TASK-126` | Correcciones P0/P1 de auditoria aplicadas y verificadas. Comandos: `npm run verify` |
| `2026-11-26` | orchestrator-agent | orchestrator-agent | `TASK-126` | Aprobada por QA -> DONE. Sin lección: Correcciones P0/P1 aprobadas sin rechazos. |
| `2026-11-26` | Equipo | orchestrator-agent | `TASK-127` | Logger JSON estructurado con X-Request-Id y contracts validate en CI. Comandos: `npm --prefix server run build && npm run backend:test && ./.agents/scripts/task.sh contracts validate` |
| `2026-11-26` | orchestrator-agent | orchestrator-agent | `TASK-127` | Aprobada por QA -> DONE. Sin lección: Implementación directa aprobada. |
| `2026-11-26` | frontend-agent | orchestrator-agent | `TASK-128` | Migrados accesos crudos de localStorage a local-store.util.ts. Comandos: `npm test -- --watch=false && npm run lint` |
| `2026-11-26` | orchestrator-agent | orchestrator-agent | `TASK-128` | Aprobada por QA -> DONE. Sin lección: Unificacion de storage aprobada. |
| `2026-11-26` | Equipo | orchestrator-agent | `TASK-129` | Codigo muerto eliminado en backend/frontend y no-unused-vars en error para server. Comandos: `npm run lint && npm run backend:typecheck && npm run backend:test` |
| `2026-11-26` | orchestrator-agent | orchestrator-agent | `TASK-129` | Aprobada por QA -> DONE. Sin lección: Limpieza ESLint aprobada. |
| `2026-11-26` | qa-security-agent | orchestrator-agent | `TASK-130` | Specs Vitest para PermissionsService, MasterSheetService y CrewService (29/29). Comandos: `npm test -- --watch=false` |
| `2026-11-26` | orchestrator-agent | orchestrator-agent | `TASK-130` | Aprobada por QA -> DONE. Sin lección: Cobertura Vitest aprobada. |
| `2026-11-26` | Equipo | orchestrator-agent | `TASK-131` | admin.controller.ts modularizado por dominio (devices, permissions, parameters). Comandos: `npm run verify && ./.agents/scripts/task.sh contracts validate` |
| `2026-11-26` | orchestrator-agent | orchestrator-agent | `TASK-131` | Aprobada por QA -> DONE. Sin lección: Modularización aprobada sin rechazos. |
| `2026-11-27` | Equipo | orchestrator-agent | `TASK-132` | Sincronizada bitacora de relevo con fecha operativa y guardia activa de hoy. Comandos: `npm run verify` |
| `2026-11-27` | orchestrator-agent | orchestrator-agent | `TASK-132` | Aprobada por QA -> DONE. Lección: LL-001. |
| `2026-11-27` | frontend-agent | orchestrator-agent | `TASK-133` | Mejoras UX y validacion en modal de registro de relevo de guardia. Comandos: `npm run verify` |
| `2026-11-27` | orchestrator-agent | orchestrator-agent | `TASK-133` | Aprobada por QA -> DONE. Sin lección: Mejoras de registro de guardia aprobadas. |
| `2026-11-27` | frontend-agent | orchestrator-agent | `TASK-134` | Corregido solapamiento de boton Ahora y alerta interactiva de checklist. Comandos: `npm run verify` |
| `2026-11-27` | orchestrator-agent | orchestrator-agent | `TASK-134` | Aprobada por QA -> DONE. Sin lección: Correcciones UX de modal de relevo aprobadas. |
| `2026-11-27` | frontend-agent | orchestrator-agent | `TASK-135` | Corregida edicion estable de hora en Ciclones con type=time, trackBy estable y guardia anti-eco. Comandos: `npm run verify` |
| `2026-11-27` | orchestrator-agent | orchestrator-agent | `TASK-135` | Aprobada por QA -> DONE. Lección: LL-002. |
| `2026-11-27` | backend-agent | orchestrator-agent | `TASK-136` | Backend: tabla operational_findings, API /api/findings, WS, contratos y tests. Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-27` | orchestrator-agent | orchestrator-agent | `TASK-136` | Aprobada por QA -> DONE. Sin lección: Backend findings API y 50/50 tests aprobados. |
| `2026-11-27` | frontend-agent | orchestrator-agent | `TASK-137` | Frontend: reporte de hallazgos con foto en Bombas, Ciclones y Reporte de Descarga + PDFs. Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-27` | orchestrator-agent | orchestrator-agent | `TASK-137` | Aprobada por QA -> DONE. Sin lección: Componente de hallazgos, 3 PDFs, renombre a Reporte de Descarga y 37/37 tests Vitest aprobados. |
| `2026-11-27` | frontend-agent | orchestrator-agent | `TASK-138` | Mejorar Reporte de Hallazgos con severidad, categoría, tag de equipo, acción inmediata y diseño industrial en UI y PDF. Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-27` | orchestrator-agent | orchestrator-agent | `TASK-138` | Aprobada por QA -> DONE. Sin lección: Reporte de Hallazgos mejorado con severidad, categoría, tag, acción inmediata y diseño industrial en UI y PDF. |
| `2026-11-27` | frontend-agent | orchestrator-agent | `TASK-139` | Separar Reporte de Hallazgos en CYCLONES_1 y CYCLONES_2 por estación. Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-27` | orchestrator-agent | orchestrator-agent | `TASK-139` | Aprobada por QA -> DONE. Sin lección: Hallazgos independientes por estación en Ciclones (CYCLONES_1 y CYCLONES_2) verificados. |
| `2026-11-27` | frontend-agent | orchestrator-agent | `TASK-140` | Integrar pestaña principal Reporte de Incidentes con estado pendiente/resuelto. Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-27` | orchestrator-agent | orchestrator-agent | `TASK-140` | Aprobada por QA -> DONE. Sin lección: Pestaña principal Reporte de Incidentes (/incidents) con estado PENDIENTE/RESUELTO y 38/38 tests Vitest aprobados. |
| `2026-11-27` | frontend-agent | orchestrator-agent | `TASK-141` | Mejorar Reporte de Incidentes con foto de cierre, filtros de fecha/guardia/SLA y alertas en Dashboard y Relevo. Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-27` | orchestrator-agent | orchestrator-agent | `TASK-141` | Aprobada por QA -> DONE. Sin lección: Foto de cierre Antes/Después, filtros fecha/guardia/SLA y alertas críticas en Dashboard y Relevo verificados. |
| `2026-11-27` | frontend-agent | orchestrator-agent | `TASK-142` | Agregar doble firma automática (quien reporta y quien resuelve) en Incidentes. Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-27` | orchestrator-agent | orchestrator-agent | `TASK-142` | Aprobada por QA -> DONE. Sin lección: Doble firma automática (quien reporta y quien resuelve) verificada en Incidentes, PDF y tests. |
| `2026-11-27` | frontend-agent | orchestrator-agent | `TASK-143` | Exportar PDF/CSV de Incidentes y alerta instantánea para incidentes CRÍTICA. Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-27` | orchestrator-agent | orchestrator-agent | `TASK-143` | Aprobada por QA -> DONE. Sin lección: Exportación PDF/CSV de Incidentes y alerta instantánea (push + campana) para incidentes CRÍTICA verificados. |
| `2026-11-28` | frontend-agent | orchestrator-agent | `TASK-144` | Pulido visual integral: cabeceras unificadas, tablas tabular-nums, sidebar agrupado con badge, dark mode y toast global. Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-28` | orchestrator-agent | orchestrator-agent | `TASK-144` | Aprobada por QA -> DONE. Sin lección: Pulido visual integral (styles.scss, Sidebar agrupado con badge, Dark Mode, Toast global) verificado. |
| `2026-11-28` | frontend-agent | orchestrator-agent | `TASK-145` | Mostrar todos los promedios de Malla -200 (Feed, OF, UF) en el reporte PDF de Ciclones. Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-28` | orchestrator-agent | orchestrator-agent | `TASK-145` | Aprobada por QA -> DONE. Sin lección: Tarjetas KPI del PDF de Ciclones actualizadas con todos los promedios de Malla -200. |
| `2026-11-28` | frontend-agent | orchestrator-agent | `TASK-146` | Actualizar identidad de Planta Concentradora a Presa de Relaves en PDFs y UI. Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-28` | orchestrator-agent | orchestrator-agent | `TASK-146` | Aprobada por QA -> DONE. Sin lección: Identidad actualizada de Planta Concentradora a Presa de Relaves en PDFs y UI. |
| `2026-11-28` | frontend-agent | orchestrator-agent | `TASK-147` | Actualizar cabecera PDF Ciclones a Estación de Ciclones y sincronizar guardia con usuario activo. Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-28` | orchestrator-agent | orchestrator-agent | `TASK-147` | Aprobada por QA -> DONE. Sin lección: Cabecera PDF Ciclones actualizada a ESTACIÓN DE CICLONES y guardia sincronizada con usuario activo. |
| `2026-11-28` | frontend-agent | orchestrator-agent | `TASK-148` | Corregir contraste Dark Mode en Incidentes/Hallazgos y etiqueta en PermissionsService. Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-28` | orchestrator-agent | orchestrator-agent | `TASK-148` | Aprobada por QA -> DONE. Sin lección: Contraste Dark Mode en Incidentes/Hallazgos y etiqueta VIEW_TAILINGS corregidos y verificados. |
| `2026-11-28` | frontend-agent | qa-security-agent | `TASK-149` | Quitar sección 2. RESUMEN DEL MUESTREO DEL TURNO en reporte PDF de Ciclones. Comandos: `npm run lint`, `npm run build` |
| `2026-11-28` | qa-security-agent | orchestrator-agent | `TASK-149` | Aprobada por QA -> DONE. Sin lección: Eliminación de sección solicitada por usuario. |
| `2026-11-29` | frontend-agent | qa-security-agent | `TASK-150` | Corregir proporción visual y curva monotónica de Tromp en Ciclones. Comandos: `npm run verify` |
| `2026-11-29` | qa-security-agent | orchestrator-agent | `TASK-150` | Aprobada por QA -> DONE. Sin lección: Corrección de curva Tromp y proporción SVG. |
| `2026-11-29` | Equipo | qa-security-agent | `TASK-151` | Eliminar botón Reabrir y bloquear modificación de incidentes resueltos. Comandos: `npm run verify` |
| `2026-11-29` | qa-security-agent | orchestrator-agent | `TASK-151` | Aprobada por QA -> DONE. Sin lección: Cierre definitivo de incidentes RESUELTO sin reapertura. |
| `2026-11-29` | backend-agent | qa-security-agent | `TASK-152` | Backend: Almacen EPP (tablas epp_items y epp_movements, API /api/epp, WS, contratos y tests). Comandos: `npm run verify` |
| `2026-11-29` | qa-security-agent | orchestrator-agent | `TASK-152` | Aprobada por QA -> DONE. Sin lección: Implementación limpia de Almacén EPP sin incidencias. |
| `2026-11-29` | frontend-agent | qa-security-agent | `TASK-153` | Frontend: Almacen EPP con escaner de camara, retiro autoservicio, ingresos y kardex. Comandos: `npm run verify` |
| `2026-11-29` | qa-security-agent | orchestrator-agent | `TASK-153` | Aprobada por QA -> DONE. Sin lección: Frontend Almacén EPP con cámara y verificación completa en verde. |
| `2026-11-29` | frontend-agent | qa-security-agent | `TASK-154` | Frontend: Linterna (Torch), escaner en Ingresos EPP y Reporte PDF oficial DS 024-2016-EM. Comandos: `npm run verify` |
| `2026-11-29` | qa-security-agent | orchestrator-agent | `TASK-154` | Aprobada por QA -> DONE. Sin lección: Linterna, escáner en Ingresos y Reporte PDF D.S. 024-2016-EM verificados en verde. |
| `2026-11-29` | tailings-engineering-agent | qa-security-agent | `TASK-155` | Tailings: Calibrar umbrales de Finos UF -200M en 1ra Estacion Ciclones (23.5% optimo, 25.5% regular). Comandos: `npm run verify` |
| `2026-11-29` | qa-security-agent | orchestrator-agent | `TASK-155` | Aprobada por QA -> DONE. Sin lección: Umbrales 1ra vs 2da Estación Ciclones calibrados y verificados. |
| `2026-11-29` | Equipo | qa-security-agent | `TASK-156` | Observabilidad de servidor: ampliar /api/health con metricas WS, SQLite WAL y backups + vista en Admin/Perfil. Comandos: `npm run verify` |
| `2026-11-29` | frontend-agent | qa-security-agent | `TASK-157` | Resiliencia offline: integrar OfflineSyncService en VehicleChecklistService y EppWarehouseService + visibilidad de items fallidos. Comandos: `npm run verify` |
| `2026-11-29` | tailings-engineering-agent | qa-security-agent | `TASK-158` | Alertas predictivas de deriva operativa (ciclones -200M, piezometros/borde libre y cobertura stock EPP). Comandos: `npm run verify` |
| `2026-11-29` | qa-security-agent | orchestrator-agent | `TASK-156` | Aprobada por QA -> DONE. Sin lección: Observabilidad /api/health implementada sin incidentes. |
| `2026-11-29` | qa-security-agent | orchestrator-agent | `TASK-157` | Aprobada por QA -> DONE. Sin lección: Resiliencia offline integrada en VehicleChecklist y EppWarehouse. |
| `2026-11-29` | qa-security-agent | orchestrator-agent | `TASK-158` | Aprobada por QA -> DONE. Sin lección: Alertas predictivas de deriva operativa implementadas. |
| `2026-11-30` | `orchestrator-agent` | `Equipo` | `TASK-111..TASK-158` | Cierre de Fase 2: 48 tareas DONE, 0 rechazos QA, 2 lecciones (`LL-001`, `LL-002`), 3 deudas saldadas (`TD-001`..`TD-003`), 0 deuda abierta. |
| `2026-11-30` | orchestrator-agent | orchestrator-agent | `TASK-111..TASK-158` | Archivadas 48 tareas DONE (FASE 2: Estabilización, Gobierno SKILL MAESTRO y Evolución Operativa) en .agents/archive/tasks_2026-11-30.md (--keep 0). |
| `2026-11-30` | devops-cloud-agent | devops-cloud-agent | `TASK-159` | Release v1.1.0 (Almacen EPP, Ciclones, Observabilidad y Alertas Predictivas). Comandos: `./.agents/scripts/validate-state.sh` |
| `2026-11-30` | qa-security-agent | orchestrator-agent | `TASK-159` | Aprobada por QA -> DONE. Sin lección: Release v1.1.0 publicado en origin/main y tag v1.1.0.. |
| `2026-11-30` | frontend-agent | qa-security-agent | `TASK-160` | Seleccion individual/multiple de eventos con reporte completo y absolucion en un solo PDF. Comandos: `npm run verify` |
| `2026-11-30` | backend-agent | qa-security-agent | `TASK-161` | Habilitar creacion de nuevos usuarios con selector de tipo/rol en Administracion. Comandos: `npm run verify` |
| `2026-11-30` | qa-security-agent | orchestrator-agent | `TASK-160` | Aprobada por QA -> DONE. Sin lección: Funcionalidad nueva verificada con npm run verify. |
| `2026-11-30` | qa-security-agent | orchestrator-agent | `TASK-161` | Aprobada por QA -> DONE. Sin lección: Funcionalidad nueva verificada con npm run verify. |
| `2026-11-30` | devops-cloud-agent | qa-security-agent | `TASK-162` | Release v1.2.0 (Eventos completos en PDF y creacion de usuarios en Administracion). Comandos: `npm run verify` |
| `2026-11-30` | qa-security-agent | orchestrator-agent | `TASK-162` | Aprobada por QA -> DONE. Sin lección: Release v1.2.0 publicado y verificado. |
