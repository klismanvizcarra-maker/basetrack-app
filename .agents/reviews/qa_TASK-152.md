# QA Review — TASK-152

- **Tarea**: Backend: Almacén EPP (`epp_items`, `epp_movements`, `/api/epp/*`, WS, contratos y tests)
- **Revisor**: qa-security-agent
- **Estado**: `APPROVED`
- **Verificación**: `npm run verify` (ESLint 0 errores, `tsc` OK, 51/51 tests backend OK, 38/38 tests frontend OK, `ng build` OK) y `task.sh contracts validate` (31 endpoints válidos).
- **Seguridad & Concurrencia**:
  - `POST /api/epp/withdraw` vincula el retiro al usuario autenticado (`req.user` / JWT) y ejecuta descuento atómico en transacción `BEGIN IMMEDIATE` (`WHERE id = ? AND is_active = 1 AND stock_current >= ?`), retornando HTTP 409 ante stock insuficiente.
  - Endpoints de catálogo, reposición (`restock`) y ajuste (`adjust`) protegidos con `requireRoles('ADMIN', 'SUPERVISOR')`.
