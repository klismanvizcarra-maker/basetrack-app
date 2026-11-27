# Glosario del Dominio e Invariantes de Negocio (Domain Glossary)

> **Propósito**: Lenguaje ubicuo e invariantes inquebrantables del dominio minero-metalúrgico de BASETRACK APP para garantizar consistencia terminológica en todo el equipo de agentes.

---

## 1. Términos del Dominio

| Término | Definición Precisa | Contexto / Módulo |
| :--- | :--- | :--- |
| **Guardia (`G1`–`G4`)** | Cada uno de los 4 grupos operativos oficiales en régimen 8x8 (1 Supervisor + 7 Operadores = 8 puestos) | `roster`, `crew`, `shift-handover`, `admin` |
| **Régimen 8x8** | Ciclo continuo de 16 días: 4 días Turno Día (07:00–19:00) + 4 días Turno Noche (19:00–07:00) + 8 días de bajada | `roster.util.ts` (`ADR-001`) |
| **Fecha Operacional (`UTC-5`)** | Fecha del turno asignada al día en que inicia el turno; el turno noche (19:00–07:00) conserva la fecha de inicio | `site-date.util.ts` (`ADR-002`) |
| **Estaciones de Bombeo** | 24 bombas oficiales distribuidas en **Sentina** (`PU001`–`PU008`), **Intermedia** (`PU011`–`PU016`) y **Torre 5** (`PU021`–`PU030`) | `pumps`, `maintenance`, `flowsheet` |
| **Baterías de Ciclones** | 1ra Estación (`CY1`/`CY2`) y 2da Estación (`CY3`/`CY4`) para clasificación de arenas; controla `% sólidos` y `% malla -200` | `cyclones`, `tailings-engineering-agent` |
| **Borde Libre / Presa** | Distancia vertical reglamentaria entre el espejo de agua/relave y la corona del dique (GISTM / D.S. 024-2016-EM) | `tailings`, `plant_parameters` |
| **Pase Operativo (LOTO)** | Liberación formal emitida por Mantenimiento (`RESOLVED`) o Supervisor/Admin para desbloquear una bomba en `Falla`/`Mantenimiento` | `maintenance`, `pumps` (`ADR-012`) |
| **Clean Slate (`Marckv`)** | Política de arranque sin datos ficticios: único admin raíz `Marckv` (usuario fantasma de sistema) y nómina oficial de 36 | `db.ts`, `admin` (`ADR-006`) |
| **Planilla Maestra** | Serie histórica consolidada de Presa & Relaves (1,487+ días) almacenada en SQLite + IndexedDB (Tiered Storage) | `dashboard`, `master-sheet.service.ts` |

---

## 2. Invariantes y Reglas de Negocio Inquebrantables

1. **Fecha Operacional Única**: Prohibido usar `new Date().toISOString().split('T')[0]` para fechar turnos; usar siempre `getCurrentActiveShift()` / `getLocalDateString()`.
2. **Bloqueo LOTO de Bombas**: Una bomba en `Falla` o `Mantenimiento` no puede volver a `Operativo` sin Pase Operativo de CMMS o Pase Directo autorizado.
3. **Promedios Metalúrgicos Exactos**: Los promedios de ciclones dividen únicamente entre muestras con `valor > 0` (`ADR-005`).
4. **Prevención de Eco en Sync**: Toda escritura derivada de evento remoto o `BroadcastChannel` debe usar `{ skipBroadcast: true }` (`ADR-004`, `ADR-015`).
5. **Autorización y Auditoría**: Toda mutación HTTP exige JWT válido y permiso granular (`requirePermission`); `audit_logs` es inmutable.
