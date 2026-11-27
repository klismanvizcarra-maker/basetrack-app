# Mapa Mental del Sistema y Flujo de Datos (System Map)

> **Propósito**: Proveer a los agentes una visión panorámica instantánea de cómo interactúan los componentes de BASETRACK APP sin tener que inspeccionar docenas de archivos. (Ver también [`.agents/brain/DATA_MAP.md`](./DATA_MAP.md) para el catálogo detallado de tablas SQLite y claves `basetrack_*`).

---

## 1. Diagrama de Flujo Principal

```mermaid
graph TD
    Client["Cliente Angular 22 PWA (src/app/)"] -->|HTTP REST + JWT| Proxy["API Express (/api, server/src/routes/index.ts)"]
    Client <-->|WebSocket <20ms| WS["Servidor WS (/ws, server/src/websocket/ws.ts)"]
    Client <-->|Offline-First| Local["Tiered Storage: localStorage (<150KB) + IndexedDB (basetrack_db)"]
    Client <-->|Multi-pestaña P2P| BC["BroadcastChannel (basetrack_sync_channel)"]
    Proxy -->|Auth / RBAC| MW["Middlewares (auth.middleware.ts)"]
    MW --> Ctrl["Controladores por Módulo (server/src/controllers/)"]
    Ctrl -->|node:sqlite WAL| DB[("SQLite (server/data/basetrack.db)")]
    Ctrl -->|Mutación| WS
    Ctrl -->|Push VAPID| Push["PushService (web-push)"]
```

---

## 2. Mapa de Directorios Clave

- **`src/app/features/`**: Módulos operativos standalone (`dashboard`, `pumps`, `cyclones`, `tailings`, `shift-handover`, `crew`, `roster`, `flowsheet`, `maintenance`, `calculators`, `vehicle-checklist`, `admin`, `profile`, `auth`, `reports`).
- **`src/app/core/`**: Autenticación (`auth/`), servicios de negocio y sync (`services/cloud-sync.service.ts`, `master-sheet.service.ts`, `crew.service.ts`, `plant-parameters.service.ts`, `pdf-export.service.ts`), almacenamiento dual (`storage/local-store.util.ts`, `indexed-db.service.ts`) y PWA/tema (`pwa/`, `theme/`).
- **`src/app/layout/` & `src/app/shared/`**: Shell (`main-layout`, `header`, `sidebar`), componentes UI reutilizables y utilidades puras (`roster.util.ts`, `site-date.util.ts`, `cyclone-metallurgy.util.ts`, `avatar.util.ts`).
- **`server/src/controllers/`**: 12 controladores Express (`auth`, `dashboard`, `pumps`, `cyclones`, `tailings`, `shift`, `maintenance`, `crew`, `vehicle`, `admin`, `sync`, `notification`).
- **`server/src/database/`**: Motor `node:sqlite` WAL y migraciones (`db.ts`), `seed.ts`, `backup.ts` (`VACUUM INTO`), `purge*.ts`, `apply_official_staff.ts`.
- **`server/src/websocket/`**: Servidor `/ws` con heartbeat 25s, autenticación JWT en `REGISTER` y prevención de eco por `deviceId`.
- **`server/tests/`**: Suite de integración backend (`api.test.ts`, 49+ tests con `tsx --test`).

---

## 3. Principales Integraciones y Despliegue

- **Cloud (Vercel + Render)**: Frontend desplegado en Vercel (`vercel.json` con rewrite `/api/*` → Render y headers `no-cache` para `sw.js`/`version.json`); backend persistente en Render (`render.yaml`) con `keepalive.yml` cada 14 min.
- **Faena / LAN Local (Docker)**: `Dockerfile` multi-stage + `docker-compose.yml` sirviendo SPA + API + WS en puerto `3001` con volumen `./data:/app/data`.
- **CI/CD**: `.github/workflows/ci.yml` ejecuta `npm run verify` (`npm run backend:test && npm run build`) en cada push/PR a `main`/`master`.
