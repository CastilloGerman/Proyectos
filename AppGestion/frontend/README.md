# AppGestion Frontend

Interfaz web **Angular 22** para el SaaS de gestión de presupuestos y facturas.

## Requisitos

- Node.js **24.22.1** LTS (`>=24.22.1`; ver `.nvmrc` en la raíz del monorepo)
- npm (incluido con Node; suele ser 11.x con Node 24)

## Instalación

```bash
npm install
```

## Desarrollo

```bash
npm start
```

Equivale a `ng serve --host 0.0.0.0 --port 4200` usando el Angular CLI de `node_modules` (no hace falta instalar `ng` global).

Si prefieres invocar el CLI a mano, usa **`npx ng`** (por ejemplo `npx ng serve`, `npx ng build`). En PowerShell/CMD, el comando suelto **`ng`** solo funciona si instalaste `@angular/cli` con `npm install -g @angular/cli`.

Abre `http://localhost:4200`. El proxy (`proxy.conf.js`) envía las peticiones a `/api` al backend en `http://localhost:8081`.

## Build

```bash
npm run build
```

Salida en `dist/appgestion-frontend/`.

## Tests

```bash
npm test
```

Runner: **Vitest** vía `ng test` (builder `@angular/build:unit-test` en `angular.json`).

> Nota B4 (2026-12-06): con Node **24.22.1**, `ng test --watch=false` da **49 archivos, 356 tests**, 0 fallos. La nota antigua de 349 tests era el árbol de P0 más las specs de dashboard aún sin commitear; esta rama no añade casos. CI usa `.nvmrc` 24.22.1.

Cobertura principal:

| Área | Ubicación | Qué valida |
|------|-----------|------------|
| Auth | `src/app/core/auth/*.spec.ts` | Servicio, guards, interceptor, JWT `sid` |
| Cálculos negocio | `src/app/core/utils/*.spec.ts` | Totales/IVA presupuesto, importe pendiente factura |
| Servicios HTTP | `src/app/core/services/*.spec.ts` | Factura, presupuesto, cliente, etc. |
| i18n | `src/app/core/i18n/*.spec.ts` | Paridad de claves entre locales |

Convención: `TestBed` + `HttpClientTestingModule` + imports desde `vitest`.

## Estructura relevante

```
src/app/
├── core/
│   ├── auth/           # JWT, guards, interceptor
│   ├── services/       # Clientes HTTP (factura, presupuesto, …)
│   └── utils/            # Lógica pura (presupuesto-costes, factura-cobro)
├── features/             # Pantallas por dominio
└── shared/               # Componentes reutilizables
```

## Dependencias principales

| Paquete | Versión | Uso |
|---------|---------|-----|
| @angular/core | 22.3.2 | Framework |
| @angular/material | 22.3.2 | Componentes UI |
| @angular/router | 22.3.2 | Navegación |
| @ngx-translate/core | 18.1.0 | Traducciones (`provideTranslateService`, `TranslatePipe`) |
| typescript | 6.0.3 | Compilación (Angular 22 exige `>=6.0 <6.1`; no se usa TypeScript 7) |
| vitest | 4.1.12 | Tests unitarios |
| jsdom | 29.1.1 | DOM en tests |
| zone.js | 0.16.3 | Change detection |
| rxjs | 7.8.x | Reactividad |

Detalle completo: [`docs/DEPENDENCIES.md`](../docs/DEPENDENCIES.md).
