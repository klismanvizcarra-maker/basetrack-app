# Lecciones Aprendidas y Antipatrones (Lessons Learned)

> **Propósito**: Registro categorizado de bugs complejos superados, trampas de dependencias y soluciones probadas para que ningún agente repita errores del pasado.
> **Comando de registro**: `./.agents/scripts/task.sh learn "<problema>" <categoría> "<causa raíz>" "<solución>" [--paths "<globs>"]`

---

## 1. Registro de Incidentes Categorizados

> **Fuente única**: esta tabla es el origen de las lecciones; la de `BRAIN.md` se regenera desde aquí (`task.sh brain sync`). **Ámbito** = globs de rutas a las que aplica la lección (`*` = general); **Estado** = `ACTIVO` u `OBSOLETA`.

| ID | Fecha | Categoría | Problema Encontrado | Causa Raíz | Solución Aplicada (Antídoto) | Ámbito | Estado |
| :---: | :---: | :---: | :--- | :--- | :--- | :--- | :---: |
| `LL-001` | 2026-11-27 | `[BANNER DE RELEVO MOSTRABA SUPERVISORES Y FECHA DE UN RELEVO ANTERIOR]` | FRONTEND:angular | loadHandovers() tomaba list[0] sin filtrar por shiftInfo.dateStr y shiftInfo.shiftName, y currentSquadStaff usaba latestHandover antes de syncOfficialSupervisorsFromCrew | Filtrar latestHandover estrictamente por fecha operativa y turno activo (getCurrentActiveShift()), usar activeGuard.code para currentSquadStaff y re-invocar initDefaultHandoverState() tras loadCrew() | `src/app/features/shift-handover/**` | `ACTIVO` |
| `LL-002` | 2026-11-27 | `[EDITAR HORA EN TABLA DE CICLONES HACÍA DESAPARECER O SALTAR FILAS]` | FRONTEND:angular | trackByGroup usaba group.time y el input type=text con focus.select() disparaba filterSamples/syncListener antes de completar el PUT en backend | Usar group.rows[0]?.id en trackByGroup, input type=time sin focus.select(), validar HH:mm con fallback y proteger onGroupTimeChange con isLocallyMutating | `src/app/features/cyclones/**` | `ACTIVO` |

---

## 2. Antipatrones Prohibidos en este Proyecto

1. **Manipulación directa del DOM (`[FRONTEND]`)**: Emplear siempre el estado reactivo del framework.
2. **Consultas SQL sin parametrizar (`[DATABASE]`)**: Prohibida la interpolación directa de variables en cadenas SQL.
3. **Secretos quemados en código (`[SECURITY]`)**: Toda credencial o URL sensible debe inyectarse vía variables `.env`.
4. **Respuestas de error con stack trace interno (`[BACKEND]`)**: Los errores 500 no deben filtrar nombres de tablas ni rutas del sistema operativo.
5. **Estilos y colores quemados en línea (`[UI/UX]`)**: Todo color, radio o sombra debe referenciar los tokens globales de diseño.
