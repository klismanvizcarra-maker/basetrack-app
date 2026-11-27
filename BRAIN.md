# Cerebro del Proyecto (Project Long-Term Brain)

> **Memoria a Largo Plazo**: Este documento almacena el conocimiento acumulado, las decisiones de arquitectura, el mapa mental del sistema y las lecciones aprendidas para evitar amnesia entre sesiones de chat y prevenir la repetición de errores pasados.

---

## 1. Mapa Mental del Sistema (*System Mental Model*)

```mermaid
graph TD
    Client[Cliente Web / Móvil] -->|HTTP / REST| Gateway[Middleware & Routing]
    Gateway -->|Payload Validado| Controller[Controlador de Entrada]
    Controller -->|Llamada DTO| DomainService[Servicio de Dominio]
    DomainService -->|Consulta / Mutación| Repo[Repositorio / ORM]
    Repo -->|SQL / NoSQL| Database[(Base de Datos)]
    DomainService -.->|Eventos Asíncronos| EventQueue[Cola / Segundo Plano]
```

---

## 2. Lecciones Aprendidas Categorizadas (*Scoped Lessons Learned*)

> **Regla de Oro**: Cada vez que se resuelva un bug complejo o se descubra una incompatibilidad de librerías, registrar el antídoto con `./.agents/scripts/task.sh learn`.
>
> **Tabla generada**: la fuente única es `.agents/brain/lessons_learned.md`; esta copia se regenera con `task.sh brain sync` y no se edita a mano. **Ámbito** = rutas a las que aplica la lección (`*` = general).

| ID | Fecha | Categoría | Problema Encontrado | Causa Raíz | Solución Aplicada (Antídoto) | Ámbito | Estado |
| :---: | :---: | :---: | :--- | :--- | :--- | :--- | :---: |
| `LL-001` | 2026-11-27 | `[BANNER DE RELEVO MOSTRABA SUPERVISORES Y FECHA DE UN RELEVO ANTERIOR]` | FRONTEND:angular | loadHandovers() tomaba list[0] sin filtrar por shiftInfo.dateStr y shiftInfo.shiftName, y currentSquadStaff usaba latestHandover antes de syncOfficialSupervisorsFromCrew | Filtrar latestHandover estrictamente por fecha operativa y turno activo (getCurrentActiveShift()), usar activeGuard.code para currentSquadStaff y re-invocar initDefaultHandoverState() tras loadCrew() | `src/app/features/shift-handover/**` | `ACTIVO` |
| `LL-002` | 2026-11-27 | `[EDITAR HORA EN TABLA DE CICLONES HACÍA DESAPARECER O SALTAR FILAS]` | FRONTEND:angular | trackByGroup usaba group.time y el input type=text con focus.select() disparaba filterSamples/syncListener antes de completar el PUT en backend | Usar group.rows[0]?.id en trackByGroup, input type=time sin focus.select(), validar HH:mm con fallback y proteger onGroupTimeChange con isLocallyMutating | `src/app/features/cyclones/**` | `ACTIVO` |

---

## 3. Quirks y Trampas Conocidas del Stack Tecnológico (*Gotchas*)

| Tecnología / Librería | Versión | Comportamiento Inesperado (Quirk) | Regla de Prevención Obligatoria |
| :--- | :---: | :--- | :--- |
| `[Librería / Framework]` | `[x.y]` | [Descripción de la trampa o bug conocido] | [Cómo evitarlo o qué sintaxis usar] |

---

## 4. Diccionario del Dominio (*Ubiquitous Language & Invariants*)

| Término de Negocio | Definición Precisa | Invariante / Regla Inquebrantable |
| :--- | :--- | :--- |
| **Usuario Activo** | Sujeto autenticado con cuenta válida | No puede acceder a operaciones si su estado es `SUSPENDED` |
| **Registro Inmutable** | Datos críticos con sello de tiempo | Los identificadores primarios y logs nunca pueden modificarse |

---

## 5. Preferencias del Desarrollador (*Human Preferences*)

- **Límites de Tamaño**: Componentes y funciones concisas (archivos menores a 200 líneas preferiblemente).
- **Tipado Estricto**: TypeScript estricto; prohibido el uso indiscriminado de `any`.
- **Formato de Respuestas**: Toda respuesta de API sigue el envoltorio `{ success: boolean, data?: T, error?: { code, message } }`.
- **Diseño & UI**: Emplear exclusivamente los tokens globales de diseño; prohibido colocar valores arbitrarios en línea.

---

## 6. Registro de Deuda Técnica Aceptada (*Technical Debt*)

> Para más detalles, consultar [`.agents/brain/tech_debt.md`](./.agents/brain/tech_debt.md).

| ID | Tarea Vinculada | Descripción de la Deuda | Solución Temporal Aplicada | Acción Definitiva Pendiente | Prioridad |
| :---: | :---: | :--- | :--- | :--- | :---: |
