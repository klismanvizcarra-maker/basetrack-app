# Veredicto de QA & Seguridad — `TASK-126`

- **Tarea**: Fix: fecha UTC-5 en restore, `borde_libre` dinámico, tipado `MAINTENANCE` y unificación de storage en `admin.component.ts`
- **Revisor**: `orchestrator-agent`
- **Estado**: **APROBADO** (`0/3` rechazos)
- **Fecha**: 2026-11-26

## Criterios de Aceptación Verificados
- [x] `server/src/controllers/admin.controller.ts` usa `siteToday()` en `restoreDatabaseBackup` en lugar de `toISOString().slice(0, 10)` (`ADR-002`).
- [x] `src/app/features/dashboard/dashboard.component.ts` evalúa `borde_libre` contra `PlantParametersService.parameters().tailings_min_freeboard_meters` (`ADR-007`).
- [x] `server/src/config/jwt.ts` y `server/src/middlewares/auth.middleware.ts` incluyen `'MAINTENANCE'` en `TokenPayload['role']` y `requireRoles()`.
- [x] `src/app/features/admin/admin.component.ts` usa `getRealtimeData` / `saveRealtimeData(..., { skipBroadcast: true })` en `loadFromStorage` y `restoreDefaults`.
- [x] `src/app/core/services/plant-parameters.service.spec.ts` agregado (7 archivos, 25/25 tests Vitest pasando).

## Comandos Ejecutados
- `npm run verify` → Exit `0`
- `./.agents/scripts/task.sh contracts validate` → Exit `0`
- `./.agents/scripts/task.sh doctor` → Exit `0`
