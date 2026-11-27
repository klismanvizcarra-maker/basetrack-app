# Registro de Deuda Técnica Aceptada (Technical Debt Register)

> **Propósito**: Documentar soluciones temporales (*workarounds*) o compromisos técnicos aceptados durante el desarrollo para evitar que se conviertan en defectos ocultos o bugs silenciosos a largo plazo.

---

## 1. Tablero de Deuda Técnica

| ID | Tarea Vinculada | Fecha | Módulo | Descripción de la Deuda | Solución Temporal Aplicada | Acción Definitiva Pendiente | Prioridad |
| :---: | :---: | :---: | :--- | :--- | :--- | :--- | :---: |
| `TD-001` | `TASK-000` | 2026-11-26 | General | Cobertura de pruebas frontend minima: solo existe src/app/app.spec.ts y npm run verify no ejecuta ng test | Workaround temporal | Crear specs para utilidades puras (roster, site-date, cyclone-metallurgy) y servicios core e integrarlos en verify/CI | `SALDADA` |
| `TD-002` | `TASK-000` | 2026-11-26 | General | Sin script npm run lint ni typecheck backend explicito en CI (.github/workflows/ci.yml) | Workaround temporal | Configurar ESLint y server tsc --noEmit dentro de npm run verify y ci.yml | `SALDADA` |
| `TD-003` | `TASK-000` | 2026-11-26 | General | Sin archivo contracts.json en raiz para validacion determinista de DTOs entre frontend y backend | Workaround temporal | Generar contracts.json desde .agents/templates/contracts_template.json y validarlo con task.sh contracts validate | `SALDADA` |

---

## 2. Criterios de Aceptación de Deuda Técnica
1. **Solo severidad Media o Baja**: Queda terminantemente prohibido aceptar deuda técnica que comprometa la seguridad (OWASP), vulnere la privacidad de datos o cause crashes del servidor.
2. **Tarea vinculada obligatoria**: Toda deuda técnica debe estar asociada a una tarea formal (`TASK-XXX`).
3. **Revisión periódica**: El `orchestrator-agent` debe revisar este tablero al inicio de cada nueva fase del proyecto para planificar tareas de refactorización y saneamiento.
