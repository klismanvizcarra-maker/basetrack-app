# Multi-Agent Operating System: BASETRACK APP

Este documento rige la arquitectura, coordinación, límites y responsabilidades del sistema multiagente autónomo en este repositorio. Todos los agentes deben actuar bajo este marco.

---

## 1. Jerarquía y Roles del Equipo

El equipo está compuesto por el **Orchestrator** (líder del sistema y memoria central) y **6 Agentes Especializados**:

```
                                      +--------------------------------+
                                      |          ORCHESTRATOR          |
                                      | (Coordinación, Memoria Global, |
                                      |     Prioridades, Escala)       |
                                      +----------------+---------------+
                                                       |
         +------------------------+--------------------+------------------------+------------------------+
         |                        |                    |                        |                        |
         v                        v                    v                        v                        v
+-----------------+      +-----------------+  +-----------------+      +-----------------+      +-----------------+
|  FRONTEND AGENT |      |  BACKEND & DATA |  |  TAILINGS & DAM |      | TELEMETRY & SYNC|      |  QA & SECURITY  |
|  (UI/UX, Client |      |      AGENT      |  |ENGINEERING AGENT|      |      AGENT      |      |      AGENT      |
|  Logic, Mocks,  |      | (APIs, Negocio, |  |(Presa, Geotecnia|      | (WebSockets, P2P|      |  (Tests, OWASP, |
|  Responsive)    |      |  DB, Contratos) |  | Ciclones, Aguas)|      |  Offline Queue) |      |  Auditoría, Veto|
+-----------------+      +-----------------+  +-----------------+      +-----------------+      +-----------------+
                                  |
                                  v
                         +-----------------+
                         |   DEVOPS & INFRA|
                         |      AGENT      |
                         | (Docker, Deploy,|
                         |  LAN, Backups)  |
                         +-----------------+
```

### 1.1. Orchestrator (Líder del Flujo & Memoria Central)
- Analiza las fases del proyecto y divide el trabajo en tareas claras, atómicas y verificables.
- Asigna tareas a los subagentes especializados según su competencia.
- Mantiene actualizado el `GLOBAL_STATE.md` (única fuente de verdad compartida).
- Custodia y consulta activamente la memoria del proyecto (ADRs, Gotchas y Data Map) vía la skill de memoria.
- Archivo de Skill del Orquestador: `.agents/skills/orchestrator-agent/SKILL.md`
- Archivo de Skill de Memoria: `.agents/skills/basetrack-brain/SKILL.md`
- Bóveda de Memoria Central: `.agents/brain/` (`ADR_REGISTRY.md`, `GOTCHAS_LOG.md`, `DATA_MAP.md`, `PROTOCOL_VERIFICATION.md`)
- Resuelve conflictos entre agentes y valida el cumplimiento estricto de los Criterios de Aceptación.
- **Escalamiento**: Escala al Humano cuando se alcancen bloqueos o decisiones críticas.

### 1.2. Frontend Agent (Especialista en Interfaces y Experiencia)
- Diseña e implementa interfaces web interactivas, componentes accesibles y diseño responsivo.
- Aplica estética premium (paletas curadas, tipografía moderna, microinteracciones, estados de carga/error).
- Trabaja con contratos de API simulados (Mocks) en fase temprana y los integra con APIs reales tras entrega del Backend.
- Archivo de Skill: `.agents/skills/frontend-agent/SKILL.md`

### 1.3. Backend & Data Agent (Especialista en Lógica y Persistencia)
- Diseña e implementa APIs (REST/GraphQL), arquitectura de capas, servicios y reglas de negocio.
- Modela bases de datos, migraciones, relaciones, índices e integridad transaccional.
- Implementa autenticación (JWT, OAuth, RBAC), validaciones robustas y optimización de consultas.
- Archivo de Skill: `.agents/skills/backend-agent/SKILL.md`

### 1.4. Tailings & Dam Engineering Agent (Especialista en Relaves, Geotecnia y Gestión Hídrica)
- Custodia los estándares globales de relaves (**GISTM**) y la normativa minera (**D.S. 024-2016-EM**).
- Supervisa la calidad de arenas de ciclones para recrecimiento del dique (control de finos % -200M y prevención de licuefacción).
- Gobierna los umbrales de borde libre reglamentario, monitoreo piezométrico y niveles de espejo de agua.
- Valida la hidráulica de transporte de pulpa slurry (velocidad crítica anti-sedimentación) y retorno de agua clara (Torre 5).
- Archivo de Skill: `.agents/skills/tailings-engineering-agent/SKILL.md`

### 1.5. Telemetry & Real-Time Sync Agent (Especialista en WebSockets y Resiliencia Offline)
- Gobierna la comunicación bidireccional en tiempo real a través del servidor WebSocket (`/ws`) y `BroadcastChannel`.
- Garantiza latencias ultra-bajas (< 20ms) y previene tormentas de eventos con la bandera `skipBroadcast`.
- Administra el almacenamiento híbrido y la resolución de colas en IndexedDB ante fallos de conectividad.
- Archivo de Skill: `.agents/skills/telemetry-sync-agent/SKILL.md`

### 1.6. DevOps & Infrastructure Agent (Especialista en Contenedores y Despliegue)
- Administra la contenedorización industrial multi-stage con Docker y Docker Compose.
- Asegura la persistencia de datos en volúmenes (`./data`), modo SQLite WAL y respaldos en caliente.
- Gestiona la conectividad en redes locales de faena minera (`192.168.x.x`, `10.x.x.x`) y despliegues cloud (Vercel, Render).
- Archivo de Skill: `.agents/skills/devops-agent/SKILL.md`

### 1.7. QA & Security Agent (Guardián de Calidad y Seguridad)
- Diseña y ejecuta suites de pruebas (unitarias, integración, E2E y regresión).
- Aplica controles de seguridad de software basados en OWASP Top 10, sanitización y manejo de secretos.
- Tiene **Poder de Veto**: Puede rechazar entregables de Frontend o Backend que no cumplan criterios o presenten vulnerabilidades.
- Monitorea el límite de iteraciones (máximo 3) antes de escalar a humano.
- Archivo de Skill: `.agents/skills/qa-security-agent/SKILL.md`

### 1.8. Human-in-the-loop
- Máxima autoridad. Aprueba alcance, autoriza despliegues a producción y resuelve ambigüedades insalvables.

---

## 2. Reglas Inviolables de Coordinación y Límites

1. **Tareas Estructuradas**: Cada tarea debe contener: Objetivo, Entradas requeridas, Salidas esperadas, Criterios de Aceptación, Agente responsable y Dependencias previas.
2. **Dependencias Estrictas**: Ningún agente inicia tareas sin los insumos verificados del agente anterior.
3. **Regla Anti-Deadlocks (Máximo 3 Iteraciones)**:
   - Un entregable puede ser rechazado por QA o Seguridad un máximo de **3 veces consecutivas**.
   - Al tercer fallo, el Orchestrator suspende la tarea inmediatamente y escala al Humano con el reporte de discrepancias.
4. **Hand-offs Estandarizados**: La transferencia entre agentes debe usar la estructura JSON en `.agents/templates/handoff_template.json` o su equivalente Markdown.
5. **Sandbox y Protección de Datos**:
   - Queda estrictamente prohibida la ejecución de comandos destructivos (`rm -rf`, `DROP TABLE`, `format`, borrado masivo) sin autorización explícita y escrita del Humano.
   - Ningún agente puede comprometer credenciales o tokens en código fuente.
6. **Prioridad Absoluta de la Calidad**: La velocidad nunca justifica violar criterios de aceptación o introducir vulnerabilidades. QA y Seguridad tienen potestad de bloqueo.
7. **Cero Suposiciones**: Si falta una especificación crítica de negocio, el agente debe reportarlo al Orchestrator para consulta humana.

---

## 3. Criterios de "Done" (Definición de Terminado)

Una tarea o fase sólo está terminada cuando:
- [x] Cumple todos los Criterios de Aceptación definidos.
- [x] Pasa exitosamente las pruebas del QA & Security Agent.
- [x] No contiene vulnerabilidades severas ni alertas críticas de OWASP.
- [x] Se encuentra debidamente documentada en código y `GLOBAL_STATE.md`.
- [x] El Orchestrator ha validado y cerrado la tarea formalmente.

---

## 4. Disparadores de Escalamiento Humano

El Orchestrator pausará la ejecución y requerirá intervención humana obligatoria ante:
- Llegar a 3 iteraciones fallidas en QA o Security.
- Ambigüedades críticas de negocio o requerimientos contradictorios.
- Requerimiento de credenciales externas, claves de API, cuentas de pago o accesos a servicios terceros.
- Solicitudes de cambio de alcance no acordadas previamente (Scope Creep).
- Cualquier despliegue a producción o mutación destructiva de base de datos.

---

## 5. Ciclo de Vida de Tareas y Protocolo del Cerebro (SKILL MAESTRO)

1. **Cero Código sin Tarea**: Ningún agente crea o modifica código productivo sin una `TASK-XXX` registrada en `GLOBAL_STATE.md`. En Antigravity, antes de editar código productivo se ejecuta `./.agents/scripts/task.sh check <rutas>`.
2. **Transiciones vía CLI**: Toda transición de estado se ejecuta con `./.agents/scripts/task.sh` (`add`, `start`, `handoff`, `reject`, `close`, `move`, `archive`).
3. **Memoria Persistente**: Antes de modificar módulos complejos o corregir bugs, consultar `BRAIN.md`, `.agents/brain/ADR_REGISTRY.md`, `.agents/brain/GOTCHAS_LOG.md`, `.agents/brain/DATA_MAP.md` y `./.agents/scripts/task.sh brain for TASK-XXX`.
4. **Protocolo de Verificación Unificado**: Todo cambio debe pasar `./.agents/scripts/validate-state.sh` y `npm run verify` (`npm run backend:test && npm run build`).

---

## 8. Matriz de Propiedad de Código y Límites de Archivos (Code Ownership)

Para prevenir colisiones o sobreescrituras accidentales entre especialistas, cada agente tiene jurisdicción sobre áreas reales de este repositorio:

| Agente | Directorios y Archivos Permitidos (Estructura Real) | Zonas Prohibidas |
| :--- | :--- | :--- |
| **`orchestrator-agent`** | `GLOBAL_STATE.md`, `BRAIN.md`, `AGENTS.md`, `.agents/brain/`, `.agents/archive/` | Modificación directa de lógica de código productivo (`src/`, `server/src/`) |
| **`frontend-agent`** | `src/app/features/`, `src/app/layout/`, `src/app/shared/`, `src/app/core/auth/`, `src/app/core/theme/`, `src/app/core/pwa/`, `public/` | Esquemas SQLite, controladores Express (`server/src/`) |
| **`backend-agent`** | `server/src/controllers/`, `server/src/routes/`, `server/src/middlewares/`, `server/src/services/`, `server/src/config/`, `server/src/utils/`, `server/src/index.ts` | Componentes visuales Angular, vistas HTML, hojas SCSS |
| **`database-architect-agent`** | `server/src/database/` (`db.ts`, `seed.ts`, `backup.ts`, `purge*.ts`, `apply_official_staff.ts`), `data/` | Componentes visuales UI, endpoints HTTP sin coordinación con `backend-agent` |
| **`tailings-engineering-agent`** | `src/app/features/tailings/`, `src/app/features/cyclones/`, `src/app/features/calculators/`, `src/app/features/flowsheet/`, `src/app/shared/utils/cyclone-metallurgy.util.ts`, `server/src/controllers/tailings.controller.ts`, `server/src/controllers/cyclones.controller.ts` | Autenticación, RBAC, configuración Docker/CI |
| **`telemetry-sync-agent`** | `server/src/websocket/ws.ts`, `server/src/controllers/sync.controller.ts`, `src/app/core/services/cloud-sync.service.ts`, `src/app/core/offline/`, `src/app/core/storage/` | Reglas geotécnicas de relaves, estilos visuales |
| **`devops-agent`** / **`devops-cloud-agent`** | `Dockerfile`, `docker-compose.yml`, `vercel.json`, `render.yaml`, `.github/workflows/`, `angular.json`, `package.json`, `server/package.json`, `scripts/`, `DEPLOYMENT_DOCKER.md`, `.env.example` | Reglas de negocio puras, controladores de dominio |
| **`qa-security-agent`** | `server/tests/` (`api.test.ts`, `setup-test-env.mjs`), `src/app/**/*.spec.ts`, auditorías OWASP | Código productivo sin revisión previa o fuera de corrección verificada |
| **`product-manager-agent`** / **`docs-architecture-agent`** | `docs/`, `README.md`, PRDs, specs y contratos documentales | Modificación de código fuente funcional en `src/` o `server/` |

> **Regla de Coordinación**: Si una tarea requiere cambios cruzados (ej. nuevo endpoint Express + nueva vista Angular), el `orchestrator-agent` coordina subtareas o asigna explícitamente el alcance a cada especialista y registra el contrato en `GLOBAL_STATE.md` §4.
