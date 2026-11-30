# Changelog

Todos los cambios notables de **BASETRACK APP** se documentan en este archivo.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el versionado sigue [Semantic Versioning](https://semver.org/lang/es/).

## [1.1.0] - 2026-11-30

### Added
- **Almacén EPP (`TASK-152`, `TASK-153`, `TASK-154`)**:
  - Tablas SQLite `epp_items` y `epp_movements` con índices, API REST `/api/epp/*`, eventos WebSocket en tiempo real y contratos en `contracts.json`.
  - Módulo `/epp-warehouse` con escáner de cámara + linterna (torch), retiro autoservicio atómico, ingresos/reposición, kardex Excel y reporte PDF oficial bajo D.S. 024-2016-EM.
- **Observabilidad del Servidor (`TASK-156`)**:
  - `GET /api/health` ampliado con métricas de `uptimeSeconds`, `wsClients`, `sqliteSizeBytes`, `walSizeBytes` y `lastBackupAt`, con panel visible en Administración y Perfil.
- **Resiliencia Offline (`TASK-157`)**:
  - Integración de `OfflineSyncService` en `VehicleChecklistService` y `EppWarehouseService` con visibilidad, reintento y descarte de ítems fallidos o expirados.
- **Alertas Predictivas de Deriva Operativa (`TASK-158`)**:
  - Motor puro `predictive-alerts.util.ts` para detección temprana de deriva en Ciclones (-200M), piezómetros/borde libre y cobertura de stock EPP en el Dashboard.

### Changed
- **Estación de Ciclones (`TASK-149`, `TASK-150`, `TASK-155`)**:
  - Calibración diferenciada de umbrales de Finos UF -200M en 1ra Estación (<= 23.5% óptimo, <= 25.5% regular, > 25.5% crítico) vs. 2da Estación.
  - Curva de Tromp monotónica (Plitt-Lynch) sin pico anómalo en 200M y proporción SVG unificada.
  - Reporte PDF de Ciclones simplificado eliminando la sección redundante de resumen de muestreo.

### Fixed
- **Incidentes (`TASK-151`)**: bloqueo definitivo en frontend y backend (`HTTP 409`) contra modificación o reapertura de incidentes en estado `RESUELTO`.
