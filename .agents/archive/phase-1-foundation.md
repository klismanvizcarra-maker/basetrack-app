# Archivo Histórico de Tareas Completadas — Fases 1 y Consolidación Operativa (`TASK-000` a `TASK-110`)

> **Nota de Adopción**: Tareas históricas migradas al formato estándar de 6 columnas de SKILL MAESTRO v2.1.0 durante la adopción brownfield (2026-11-26).

| ID Tarea | Descripción | Asignado a | Estado | Iteración QA | Criterios de Aceptación |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `TASK-000` | Configuración del Sistema Multiagente | `orchestrator-agent` | `DONE` | 0/3 | Reglas, agentes, estado global y plantillas listos |
| `TASK-001` | Backend & Persistencia de Datos | `backend-agent` | `DONE` | 0/3 | Express + TypeScript + SQLite, migraciones, modelos, seeds y endpoints REST funcionales |
| `TASK-002` | Frontend Core, Layout & Shared UI System | `frontend-agent` | `DONE` | 0/3 | Estructura `src/app/`, layout, sidebar, header y shared UI |
| `TASK-003` | Frontend Features & Módulos Operativos | `frontend-agent` | `DONE` | 0/3 | Dashboard, Shift-Handover, Pumps, Cyclones, Tailings, Maintenance, Admin conectados |
| `TASK-004` | QA, Pruebas Automatizadas & Auditoría OWASP | `qa-security-agent` | `DONE` | 0/3 | Tests de endpoints, verificación de compilación, auditoría OWASP y cero secretos expuestos |
| `TASK-005` | Despliegue en Vercel & Pipeline CI/CD | `orchestrator-agent` | `DONE` | 0/3 | Repositorio GitHub conectado, vercel.json configurado y sincronización continua habilitada |
| `TASK-006` | Integración de Planilla Metalúrgica de 2da Estación de Ciclones | `Equipo` | `DONE` | 0/3 | Tabla metalúrgica con % sólidos y % malla 200, cálculo de promedios, persistencia y tests |
| `TASK-007` | Transformación Visual a Tema Blanco Puro Enterprise | `frontend-agent` | `DONE` | 0/3 | Paleta blanca pura (#ffffff, #f8fafc), alto contraste slate (#0f172a) y componentes claros |
| `TASK-008` | Persistencia y Precarga de Módulo Administración | `Equipo` | `DONE` | 0/3 | Precarga de usuarios y logs SCADA, fallback localStorage, seeds SQLite y soporte offline |
| `TASK-009` | Módulo de Configuración de Cuenta & Perfil de Usuario | `Equipo` | `DONE` | 0/3 | Edición de nombres, cambio seguro de contraseña, subida de foto/avatar y persistencia |
| `TASK-010` | Unificación Global de Paleta Verde Esmeralda & Menta Industrial | `frontend-agent` | `DONE` | 0/3 | Paleta esmeralda (#059669/#047857), fondos menta, botones, tabs y gráficas unificados |
| `TASK-011` | PWA Completa & Modo Instalable en Celulares y Tablets | `Equipo` | `DONE` | 0/3 | Manifest web, Service Worker caching, iconos 192/512px y guía de instalación nativa |
| `TASK-012` | Generador de Reportes en PDF Oficial de Turno & Modo Offline IndexedDB | `Equipo` | `DONE` | 0/3 | Exportador PDF A4 oficial, motor IndexedDB local y sincronización en cola |
| `TASK-013` | Gestión de Cuadrilla & Asignación de Operadores por Área | `Equipo` | `DONE` | 0/3 | Tablero de posiciones críticas, check-in EPP/charla 5m, persistencia SQLite y offline |
| `TASK-014` | Carga Masiva de Personal por Lote desde Administración | `Equipo` | `DONE` | 0/3 | Importación masiva CSV/Excel, validación en vivo, transacción SQLite y sync con crew_members |
| `TASK-015` | Persistencia en Tiempo Real y Preservación de Fotos/Perfil | `Equipo` | `DONE` | 0/3 | Utilidad local-store dual (LocalStorage+IndexedDB), compresión Canvas a 45KB y sync cuadrilla |
| `TASK-016` | Auditoría de Seguridad, Login Obligatorio y Cero Backdoors | `qa-security-agent` | `DONE` | 0/3 | Eliminación de auto-login y backdoor demo, JWT estricto y pruebas automatizadas |
| `TASK-017` | Sincronización en la Nube Multi-Dispositivo (Cloud Realtime Sync) | `Equipo` | `DONE` | 0/3 | CloudSyncService, BroadcastChannel P2P, endpoints /api/sync/push y /api/sync/pull en SQLite |
| `TASK-018` | Corrección de Posicionamiento y Centrado de Modales | `frontend-agent` | `DONE` | 0/3 | Centrado vertical en viewport, desacople de transform, z-index 99999 |
| `TASK-019` | Posiciones Dinámicas y Creación de Nuevos Puestos en Cuadrilla | `Equipo` | `DONE` | 0/3 | Modal de creación de posiciones, asignación multi-guardia y migración SQLite sin CHECK |
| `TASK-020` | Exportación de Reportes PDF en 1 Hoja (Bombas, Ciclones, Descarga) | `frontend-agent` | `DONE` | 0/3 | Botón Exportar PDF (1 Hoja) con maquetación A4 portrait estricta |
| `TASK-021` | Generación y Descarga Directa de PDF sin Diálogos del Navegador | `frontend-agent` | `DONE` | 0/3 | Motor cliente con jsPDF y html2canvas (PdfExportService) con descarga directa .pdf |
| `TASK-022` | Auditoría Integral de Fallas y Mejoras (Test Suite 100%, Auth Robusto, Backup & Restore Total) | `Equipo` | `DONE` | 0/3 | Seeds idempotentes, 10/10 tests backend, build sin advertencias CommonJS y backup/restore JSON |
| `TASK-023` | Gestión Avanzada de Usuarios y Monitor de Terminales (Fleet Manager) | `Equipo` | `DONE` | 0/3 | Búsqueda reactiva, filtros guardia/rol, monitor de flota y revocación remota FORCE_LOGOUT |
| `TASK-024` | Ficha Operacional de Planta en Mi Perfil (DNI, Canal de Radio, Anexo, Especialidad) | `Equipo` | `DONE` | 0/3 | Ficha de guardia en Mi Perfil, propagación bidireccional a crew_members y test #13 |
| `TASK-025` | Unificación del Color de Identidad Institucional a Azul Cobalto Real (#031795) | `frontend-agent` | `DONE` | 0/3 | Tokens CSS, layout, header, sidebar, login, profile, admin, PDF y gráficas en #031795 |
| `TASK-026` | Integración Exhaustiva del Color de Marca en Toda la Aplicación | `frontend-agent` | `DONE` | 0/3 | Barrido integral en todos los componentes, modales, reportes PDF y clases globales |
| `TASK-027` | Auditoría Integral de Fallas y Resiliencia de Red / Offline / CORS | `Equipo` | `DONE` | 0/3 | getApiBaseUrl() dinámico para LAN/PWA, CORS dinámico y descarte 4xx en cola IndexedDB |
| `TASK-028` | Integración del Isotipo y Logotipo Oficial BASETRACK en Toda la Aplicación | `frontend-agent` | `DONE` | 0/3 | Despliegue global del isotipo oficial en favicon, PWA, sidebar, login y reportes PDF |
| `TASK-029` | Reestructuración Operacional a 4 Guardias (G1-G4) y 8 Puestos Oficiales de Planta | `Equipo` | `DONE` | 0/3 | Modelo 4 guardias (G1-G4) con 8 posiciones por guardia, 32 trabajadores y migraciones SQLite v3 |
| `TASK-030` | Auditoría integral de seguridad y resiliencia lógica | `Equipo` | `DONE` | 0/3 | Blindaje de auth, validación en changePassword, compresión canvas y 15/15 tests backend |
| `TASK-031` | Depuración Total de Guardia Activa y Migración Completa a G1–G4 | `Equipo` | `DONE` | 0/3 | Purga de Guardia A/B/C en DB, controladores, servicios y PDF; 15/15 tests y build limpio |
| `TASK-032` | Módulo de Calculadora Metalúrgica y de Operaciones en Terreno | `frontend-agent` | `DONE` | 0/3 | 4 calculadoras de campo (Balanza Marcy, Floculante, Dilución de Pulpa y Aforador Parshall) |
| `TASK-033` | Sistema Integral de Modo Oscuro y Diseño Industrial Nocturno | `frontend-agent` | `DONE` | 0/3 | ThemeService con signals y persistencia, paleta nocturna sin alterar PDF A4 |
| `TASK-034` | Optimización Móvil Nativa, Bloqueo Total de Zoom y Safe Areas | `frontend-agent` | `DONE` | 0/3 | Viewport locked, bottom-sheet en modales, font-size 16px y soporte safe-area |
| `TASK-035` | Diagnóstico y resolución de sincronización multi-dispositivo y persistencia en Vercel | `Equipo` | `DONE` | 0/3 | Arquitectura híbrida documentada, sincronización local y backend Render configurado |
| `TASK-036` | Auditoría Exhaustiva de Código, Resiliencia Runtime y Sanitización de Tipos | `Equipo` | `DONE` | 0/3 | Fallback universal de clipboard, guardas SSR en localStorage y 15/15 tests |
| `TASK-037` | Integración Global del Backend Cloud Render | `Equipo` | `DONE` | 0/3 | Backend Node 22 desplegado en Render con SQLite y sync multi-dispositivo |
| `TASK-038` | Módulo de Checklists Digitales Pre-Uso de Camionetas Mineras 4x4 | `Equipo` | `DONE` | 0/3 | Inspección de 26 puntos DS-024-2016-EM, fotos Canvas, tabla vehicle_checklists y 17/17 tests |
| `TASK-039` | Gestión de Personal: Apartado "Guardias" (G1-G4) & Vista Scoped para Supervisores | `Equipo` | `DONE` | 0/3 | Gestión de 4 guardias G1-G4 en Admin, persistencia supervisor_operators y vista para supervisores |
| `TASK-040` | Auditoría Integral, Hardening de Autenticación, Resiliencia IndexedDB y Suite 20/20 | `Equipo` | `DONE` | 0/3 | Expiración JWT 401, IndexedDB v2 autoreparable y suite de pruebas 20/20 aprobadas |
| `TASK-041` | Sistema de Roster de Guardias y Rol de Turnos Operacional (Régimen Minero 8x8) | `Equipo` | `DONE` | 0/3 | Motor rotativo 8x8 continuo (roster.util.ts), calendario mensual, filtros y PDF A4 |
| `TASK-042` | Acreditación Automática en Relevos y Reportes PDF & Modo Offline Avanzado | `Equipo` | `DONE` | 0/3 | Acreditación automática con Nombre, DNI y Puesto; toast de red y backup JSON |
| `TASK-043` | Auditoría Integral de la App, Erradicación de Errores de Runtime y Resiliencia Global | `Equipo` | `DONE` | 0/3 | Corrección NG0200/NG0203, IndexedDB v3, GlobalErrorHandler y 20/20 tests backend |
| `TASK-044` | Resolución de Deuda Técnica: Roles, Tipos Legacy, JWT Expirado y ngOnDestroy | `Equipo` | `DONE` | 0/3 | Unificación UserRole, isTokenExpired en AuthService/authGuard y OnDestroy en Header |
| `TASK-045` | Optimización UX en Asignación de Cuadrilla: Resta Dinámica de Operadores | `frontend-agent` | `DONE` | 0/3 | Nombres limpios sin estrellas ni roles redundantes y resta automática de operadores ocupados |
| `TASK-046` | Tablero de Inicio de Guardia Limpio y Acciones Rápidas (Limpiar / Auto-Asignar) | `frontend-agent` | `DONE` | 0/3 | Posiciones vacantes al inicio, supervisor asignado y botones Limpiar/Auto-Asignar |
| `TASK-050` | Edición Directa en Tabla de Ciclones, Gestión por Hora Completa y PDF Checklist Vehicular | `Equipo` | `DONE` | 0/3 | Edición inline en ciclones por hora completa y VehicleChecklistReportPdfComponent A4 |
| `TASK-051` | Sistema Híbrido de Permisos: RBAC + Matriz de Permisos & Excepciones Individuales | `Equipo` | `DONE` | 0/3 | Matriz de 7 permisos en SQLite, requirePermission, PermissionsService y UI en /admin |
| `TASK-052` | Carga Masiva de Personal por Lote Organizada por Guardias (G1-G4) y Supervisores | `Equipo` | `DONE` | 0/3 | Selector de guardia destino, plantillas CSV, previsualización y auto-vinculación SQLite |
| `TASK-053` | Edición Directa en Tabla de Ciclones e Inserción/Borrado por Hora Completa | `Equipo` | `DONE` | 0/3 | Inserción directa de 2 muestras por hora sin modales y recálculo de promedios en vivo |
| `TASK-054` | Limpieza Total de Campos Vacíos y Auto-Selección en Foco en Planilla de Bombas | `Equipo` | `DONE` | 0/3 | Erradicación de cadenas '---'/'n/d', sanitizeSheetData y onFocusSelect() |
| `TASK-055` | Unificación Cromática de Pozas Sentina al Azul Cobalto Real BASETRACK (#031795) | `frontend-agent` | `DONE` | 0/3 | Cabecera Azul Cobalto #031795 en Pozas Sentina web y PDF A4 |
| `TASK-056` | Guardado Automático Continuo, Supresión de Botón Manual y Etiqueta PDF | `Equipo` | `DONE` | 0/3 | Autosave debounced continuo con insignia visual y etiqueta unificada 'Exportar PDF' |
| `TASK-057` | Sincronización y Cálculo con Datos Reales en Informe Oficial de Relevo de Guardia | `Equipo` | `DONE` | 0/3 | Disponibilidad de bombas, balance metalúrgico, presa y cuadrilla calculados en vivo |
| `TASK-058` | Sincronización Estricta del Cambio de Guardia con el Roster 8x8 y Purga de Mocks | `Equipo` | `DONE` | 0/3 | Vinculación a getCurrentActiveShift(), purga de mocks y meta calibrada a 24,500 Ton |
| `TASK-059` | Revisión Completa de la App, Corrección de Errores e Incoherencias y Detalle Fino | `Equipo` | `DONE` | 0/3 | Erradicación de residuos mock y vinculación dinámica a rotación 8x8 y nómina de 36 |
| `TASK-060` | Auditoría y Fortalecimiento Integral de Seguridad (OWASP, Rate Limiting, RBAC) | `qa-security-agent` | `DONE` | 0/3 | Revocación en caliente, rate limiting en login, cabeceras OWASP y requirePermission |
| `TASK-061` | Administrador Único (Marckv) y Nómina Oficial Exclusiva de 36 Integrantes CSV | `Equipo` | `DONE` | 0/3 | Purga de cuentas mock, Marckv admin único y nómina exclusiva de 36 integrantes |
| `TASK-063` | Revisión Integral de la App, Erradicación de Datos Sintéticos y Blindaje de Reset App | `Equipo` | `DONE` | 0/3 | Corrección TS backend, test #22 reset-app y erradicación de fallbacks sintéticos |
| `TASK-064` | Auditoría Integral de la App, Erradicación de Incoherencias y Robustecimiento Vercel/Proxy | `Equipo` | `DONE` | 0/3 | Title /roster en Header, supervisores dinámicos en CSV y rewrite /api en vercel.json |
| `TASK-065` | Purga Total y Absoluta de Datos: Base de Datos en Cero y Cero Hardcoded Names | `Equipo` | `DONE` | 0/3 | BD en cero salvo Admin Marckv, erradicación de nombres hardcodeados y 22/22 tests |
| `TASK-066` | Blindaje de Clean Slate, Supresión de Re-Inserción de Supervisores y Deploy Vercel | `Equipo` | `DONE` | 0/3 | Reset app limpio, CrewService sin restaurar caché obsoleto y deploy sincronizado |
| `TASK-067` | Blindaje de Administrador Fantasma, Desacoplamiento de Seguridad y Optimización Móvil | `Equipo` | `DONE` | 0/3 | Admin fantasma aislado, clean slate v5, barra táctil móvil, safe-areas y 22/22 tests |
| `TASK-068` | Auditoría y Corrección Integral de Errores en Modo Oscuro | `frontend-agent` | `DONE` | 0/3 | Contraste y variables CSS en modales, roster, cuadrilla, admin, datepickers y login |
| `TASK-069` | Mejora Integral del Módulo Cambio de Guardia (Bitácora de Relevo) | `Equipo` | `DONE` | 0/3 | Supervisores oficiales, dotación 8 puestos, autocarga de métricas, checklist y doble firma |
| `TASK-070` | Auditoría y Blindaje de Configuración de Cuenta & Perfil de Usuario | `Equipo` | `DONE` | 0/3 | Sync /profile, verificación estricta de contraseña actual, tema light/dark y 23/23 tests |
| `TASK-071` | Calibrador de Parámetros de Planta & Metas Operacionales en Administración | `Equipo` | `DONE` | 0/3 | PlantParametersService, tabla plant_parameters, endpoints GET/PUT y test #24 |
| `TASK-072` | Mejora Visual y Funcional de la Matriz de Permisos & Control de Accesos (RBAC) | `Equipo` | `DONE` | 0/3 | Conmutadores .perm-toggle-btn, tarjetas KPI de cobertura, filtros y modo oscuro |
| `TASK-073` | Erradicación Total de Datos Antiguos/Sintéticos en Reportes PDF y Clean Slate | `Equipo` | `DONE` | 0/3 | Supresión de fallbacks hardcodeados en PDFs y posiciones vacantes limpias |
| `TASK-074` | Corrección Integral de Errores de Lógica, Promedios Metalúrgicos y Desincronizaciones | `Equipo` | `DONE` | 0/3 | Promedios >0 en ciclones, skipBroadcast, fecha UTC-5 en turno noche y 24/24 tests |
| `TASK-075` | Creación e Integración de la Skill Cerebro (`basetrack-brain`) y Bóveda `.agents/brain/` | `orchestrator-agent` | `DONE` | 0/3 | ADR_REGISTRY, GOTCHAS_LOG, DATA_MAP, PROTOCOL_VERIFICATION y skill basetrack-brain |
| `TASK-076` | Contenedorización Industrial Multi-Stage (Docker, Docker Compose y Persistencia SQLite) | `Equipo` | `DONE` | 0/3 | Dockerfile multi-stage, docker-compose ./data, SPA+API unificados y DEPLOYMENT_DOCKER.md |
| `TASK-077` | WebSockets en Tiempo Real & Telemetría de Ultra-Baja Latencia (< 20ms) | `Equipo` | `DONE` | 0/3 | Servidor WS /ws, heartbeat 25s, CloudSyncService con fallback 6s y test #25 |
| `TASK-078` | Auditoría Exhaustiva de la App, Brechas de Telemetría y Sincronización Reactiva | `Equipo` | `DONE` | 0/3 | Cobertura WS total en controladores y suscripción basetrack_cloud_sync con OnDestroy |
| `TASK-079` | Integración de Skills Especializadas: devops-agent, orchestrator-agent y telemetry-sync-agent | `orchestrator-agent` | `DONE` | 0/3 | Creación de las 3 skills especializadas y actualización de jerarquía en AGENTS.md |
| `TASK-080` | Optimización y Especialización Integral de las 7 Skills del Sistema Multiagente | `Equipo` | `DONE` | 0/3 | Alineación técnica de las 7 skills al stack industrial; 25/25 tests y build limpio |
| `TASK-081` | Integración de la Skill Especializada de Relaves (`tailings-engineering-agent`) | `orchestrator-agent` | `DONE` | 0/3 | Gobierno GISTM y D.S. 024-2016-EM, actualización de AGENTS.md y 25/25 tests |
| `TASK-082` | Automatización Integral: Comando Verify, ADR-011 Relaves, CI GitHub Actions y Backup SQLite | `Equipo` | `DONE` | 0/3 | npm run verify, .github/workflows/ci.yml, VACUUM INTO en backup.ts y ADR-011 |
| `TASK-083` | Auditoría Integral de la App, Erradicación de Advertencias de Build y Tipado OnDestroy | `Equipo` | `DONE` | 0/3 | Declaración OnDestroy en vistas, calibración SCSS en angular.json y 0 warnings |
| `TASK-084` | Sincronización Reactiva Instantánea Sin F5 (Intra-Pestaña, NgZone & Fechas ISO) | `Equipo` | `DONE` | 0/3 | ChangeDetectorRef/NgZone en vistas, normalización YYYY-MM-DD y 26/26 tests |
| `TASK-085` | Desbloqueo de Ciclo de Bombas, Supresión de Auto-Reversión por Eco Local y Pase Directo | `frontend-agent` | `DONE` | 0/3 | Flag isLocallyMutating, verificación dinámica de bloqueo y Pase Directo Supervisor/Admin |
| `TASK-086` | Auditoría Integral y Revisión Exhaustiva de Todos los Módulos de la Aplicación | `Equipo` | `DONE` | 0/3 | Verificación 16 endpoints, input date nativo en bombas, 401 limpio y 26/26 tests |
| `TASK-087` | Resolución de Truncamiento de Tabla de Bombas & Blindaje de Bloqueo de Mantenimiento | `Equipo` | `DONE` | 0/3 | Blindaje isLockedByMaintenance, fusión 24 bombas oficiales y saneamiento CloudSync |
| `TASK-088` | Erradicación Definitiva de Falla en Tabla de Bombas (Set O(1) y 24 Bombas) | `Equipo` | `DONE` | 0/3 | Set en memoria lockedPumpTags O(1), normalizePumpList 24 bombas y fallback de estado |
| `TASK-089` | Padrón Dinámico de Camionetas Mineras (4x4): Altas, Bajas y Actualización de Placas | `Equipo` | `DONE` | 0/3 | Tabla vehicles, CRUD completo, cascada en checklists, baja lógica y test #27 |
| `TASK-090` | Optimización de Carga Instantánea, Desbloqueo de Red y Prevención de Cold Starts | `Equipo` | `DONE` | 0/3 | Enrutamiento LAN en api.config.ts, SW v9 timeout 3.5s y workflow keepalive.yml |
| `TASK-091` | Erradicación del Bucle Infinito de Eventos DOM (Ping-Pong Recursivo) y CPU 100% | `Equipo` | `DONE` | 0/3 | Supresión de emisión basetrack_cloud_sync en saveRealtimeData y guarda source==='local' |
| `TASK-092` | Automatización de Pruebas en Safari macOS y Verificación de Rendimiento | `Equipo` | `DONE` | 0/3 | Navegación de 10 módulos en <=1ms, memoria WebKit 195 MB y 0 fugas de memoria |
| `TASK-093` | Auto-Actualización en Vivo en Vercel & Cache-Busting Multi-Nivel | `Equipo` | `DONE` | 0/3 | version.json, Cache-Control en vercel.json, SW v10 SKIP_WAITING y test #28 |
| `TASK-094` | Resolución Directa de WebSockets en Vercel & Auto-Generación de Versiones | `Equipo` | `DONE` | 0/3 | getWsUrl() directo a Render en Vercel y generate-version.mjs en npm run build |
| `TASK-095` | Blindaje de Seguridad: Auth en Sync/WS, Lecturas Protegidas y Sesión No Replicable | `Equipo` | `DONE` | 0/3 | JWT obligatorio en GET/sync/WS REGISTER, sin secreto conocido y 31/31 tests |
| `TASK-096` | Optimización Integral de la Versión Móvil: Mobile Operations Quick Hub y Zero-Overflow | `frontend-agent` | `DONE` | 0/3 | Mobile Hub, barra inferior táctil, selector estación en bombas y 35/35 tests |
| `TASK-097` | Curva Metalúrgica de Ciclones (-200M / Tromp) y Cierre de Turno de Bombas | `Equipo` | `DONE` | 0/3 | Curva de Tromp SVG, tabla pump_shift_closures, historial y 36/36 tests |
| `TASK-098` | Resolución Integral de Acceso / Login: Claves Oficiales y Soporte DNI para Operadores | `Equipo` | `DONE` | 0/3 | Hash Marckv blindado y autenticación por DNI para los 36 integrantes oficiales |
| `TASK-099` | Orden Cronológico Operacional de Baterías de Ciclones (1ra Estación antes de 2da) | `frontend-agent` | `DONE` | 0/3 | Tabs 1RA ESTACIÓN (CY1/2) antes de 2DA ESTACIÓN (CY3/4) y 36/36 tests |
| `TASK-100` | Revisión y Blindaje Integral del Módulo Mantenimiento (CMMS v2.6) | `Equipo` | `DONE` | 0/3 | CAN_RECORD_DATA para MAINTENANCE, padrón de tags oficiales, DELETE seguro y 41/41 tests |
| `TASK-101` | Rediseño Intuitivo del Módulo Administración: Hub Ejecutivo y Centro de Respaldos | `Equipo` | `DONE` | 0/3 | 4 tarjetas KPI, navegación en 4 dominios y pestaña SYSTEM_BACKUPS |
| `TASK-102` | Módulo Dedicado Flowsheet P&ID Presa Cortadera (/flowsheet) con Visor Ultra-HD 4K | `Equipo` | `DONE` | 0/3 | Visor pan/zoom 50%-500%, 8 zonas, hotspots SCADA y drawer técnico |
| `TASK-103` | Matriz de Priorización Flowsheet P&ID: Telemetría Viva, Buscador TAGs y Radar PiP | `Equipo` | `DONE` | 0/3 | Telemetría en marcadores, buscador 38 TAGs con fly-to, radar PiP y badges OT |
| `TASK-104` | Supresión de Pestaña Telemetría Mock y Unificación de Dashboard en Planilla Maestra | `Equipo` | `DONE` | 0/3 | Eliminación de datos dummy en Dashboard y unificación en Planilla Maestra |
| `TASK-105` | Bitácora de Relevo de Guardia v2.0: Integración CMMS (OTs Activas) y Timeline | `Equipo` | `DONE` | 0/3 | Columnas maintenance_orders y timeline_events en SQLite, PDF A4 y 41/41 tests |
| `TASK-106` | Navegador Rápido de Mes y Año & Optimización Intuitiva del Rol de Guardias | `Equipo` | `DONE` | 0/3 | Selectores Mes/Año, filtros G1-G4 con apellido de supervisor e infografía 8x8 |
| `TASK-107` | Rediseño de Instalación PWA: Micro-Tarjeta en Sidebar y Detección de SO | `Equipo` | `DONE` | 0/3 | Micro-tarjeta PWA, detección macOS/iOS/Android/Windows en PwaService y guía modal |
| `TASK-108` | Identidad de Usuario & Avatares SVG Offline y Centro de Notificaciones SCADA | `Equipo` | `DONE` | 0/3 | avatar.util.ts SVG offline, cero dependencias externas y NotificationService vivo |
| `TASK-109` | Transición a Iconografía Minimalista SVG Vectorial (Erradicación de Emojis en UI) | `Equipo` | `DONE` | 0/3 | Migración de tabs PWA, Mobile Hub, Admin y Roster a SVGs vectoriales |
| `TASK-110` | Estandarización Iconográfica Monocromática Minimalista Global (Zero Emojis) | `Equipo` | `DONE` | 0/3 | Cero emojis en src/, SVG monocromáticos consistentes y 41/41 tests |
