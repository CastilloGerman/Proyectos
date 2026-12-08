# Dependencias del proyecto

**Entorno recomendado:** JDK **21** (compilación y ejecución de la API), Node **24.22.1 LTS** (`>=24.22.1`) y npm **11.x** para el frontend, servidor **PostgreSQL 18+** (producción actual: **Neon 18.7 aarch64**; compatible con el driver JDBC gestionado por Spring Boot).

**Última revisión:** P0 + cierre **FASE A** + **P0.1 (OpenPDF 3.0.7, PDF 1.7)** + **B1 (Testcontainers 2.0.5)** + **B2 (Spring Boot 4.2.0)** + **B4 (Angular 22.3.2, TypeScript 6.0.3, ngx-translate 18.1.0)**, **2026-12-06**. Versiones comprobadas con `npm ls`, `mvn dependency:list`, `./mvnw -v` (Git Bash/MSYS) y consultas a GitHub, Docker Hub, Maven Central y nodejs.org.

Versiones de referencia: [`pom.xml`](../pom.xml) (parent BOM), [`api/pom.xml`](../api/pom.xml), [`frontend/package.json`](../frontend/package.json). Comandos de test: [README § Tests](../README.md#tests).

## API (Maven)

Parent BOM: **Spring Boot 4.2.0** (`spring-boot-starter-parent` en el `pom.xml` raíz). Se usa `spring-boot-starter-classic` como puente de classpath; los starters concretos heredan la versión del BOM. Flyway queda en **12.11.0** del BOM (no se fija a 13). El BOM trae Spring Framework **7.1.0**, Spring Security **7.2.0**, Jackson **3.1.8**, Hibernate **7.4.15.Final** y Testcontainers **2.0.5** (el import explícito de `testcontainers-bom` se quitó en B2). La cabecera reenviada es `server.request.header.forwarded.strategy=none`.

| Grupo | Artefacto | Versión | Uso |
|-------|-----------|---------|-----|
| org.springframework.boot | spring-boot-starter-webmvc | 4.2.0 (BOM) | REST API |
| org.springframework.boot | spring-boot-starter-data-jpa | 4.2.0 (BOM) | Persistencia |
| org.springframework.boot | spring-boot-starter-validation | 4.2.0 (BOM) | Validación |
| org.springframework.boot | spring-boot-starter-security | 4.2.0 (BOM) | Seguridad |
| org.springframework.boot | spring-boot-starter-cache | 4.2.0 (BOM) | Abstracción `@Cacheable` |
| org.springframework.boot | spring-boot-jackson2 | 4.2.0 (BOM) | ObjectMapper Jackson 2 (código existente) |
| com.github.ben-manes.caffeine | caffeine | (BOM) | Caché in-memory (`/materiales/top-usados`) |
| org.springframework.boot | spring-boot-starter-actuator | 4.2.0 (BOM) | Health/actuator |
| org.springframework.boot | spring-boot-starter-mail | 4.2.0 (BOM) | Envío de correos |
| org.springframework.boot | spring-boot-starter-flyway | 4.2.0 (BOM) | Migraciones de esquema |
| org.flywaydb | flyway-database-postgresql | 12.11.0 (BOM) | Soporte Flyway para PostgreSQL 18+ |
| io.jsonwebtoken | jjwt-api / jjwt-impl / jjwt-jackson | 0.13.0 | JWT |
| com.stripe | stripe-java | 25.6.0 | Pagos (migración mayor pendiente, P2) |
| com.bucket4j | bucket4j-core | 8.10.1 | Rate limit de auth (migración mayor pendiente, P2) |
| com.github.librepdf | openpdf | 3.0.7 | Generación PDF (`org.openpdf.*`); riesgo residual **mitigado**, ver A1 |
| com.google.zxing | core / javase | 3.5.4 | QR/TOTP |
| com.warrenstrange | googleauth | 1.5.0 | TOTP RFC 6238 (sin releases recientes; P2) |
| org.postgresql | postgresql | 42.7.14 (runtime) | Base de datos |
| org.projectlombok | lombok | (optional) | Reducción de boilerplate |

**Maven Wrapper:** **3.10.2** (`.mvn/wrapper/maven-wrapper.properties`). `AppGestion/mvnw` está en **LF** y con modo **100755**; `.gitattributes` fuerza `mvnw text eol=lf` y `*.cmd text eol=crlf`. La imagen de build de Vercel usa el tag exacto `maven:3.10.2-eclipse-temurin-21-alpine` (`Dockerfile.vercel`). Java sigue fijado en **21**.

### API — tests (scope `test`)

| Grupo | Artefacto | Versión | Uso |
|-------|-----------|---------|-----|
| org.springframework.boot | spring-boot-starter-test-classic | 4.2.0 (BOM) | JUnit 5, Mockito, AssertJ |
| org.springframework.security | spring-security-test | (BOM) | MockMvc + seguridad |
| com.tngtech.archunit | archunit-junit5 | 1.5.1 | Reglas de capas (`ArchitectureTest`) |
| org.testcontainers | testcontainers-junit-jupiter / testcontainers-postgresql | 2.0.5 (BOM) | Integración con PostgreSQL real (`postgres:18-alpine`) |
| com.h2database | h2 | (BOM) | Perfil `test` en memoria |

Testcontainers 2.0 ya no arrastra JUnit 4: `junit:junit` y `hamcrest-core` salen del árbol de test. Los tests del proyecto siguen en JUnit Jupiter.

## Frontend (npm)

| Paquete | Versión | Uso |
|---------|---------|-----|
| @angular/core / common / compiler / forms / router / platform-browser / service-worker / animations | 22.3.2 | Framework |
| @angular/material / @angular/cdk | 22.3.2 | Componentes UI |
| @angular/cli / @angular/build | 22.3.0 | Toolchain de build y tests |
| @angular/compiler-cli | 22.3.2 | Compilación AOT |
| typescript | 6.0.3 | Compilación (strict; Angular 22 exige `>=6.0 <6.1`; no se usa TypeScript 7) |
| @ngx-translate/core / http-loader | 18.1.0 | i18n (`provideTranslateService` y `TranslatePipe`; ya no hay `TranslateModule`) |
| vitest | 4.1.12 | Unit tests (`ng test` → `@angular/build:unit-test`) |
| jsdom | 29.1.1 | DOM en tests |
| tslib | 2.9.1 | Helpers de runtime |
| zone.js | 0.16.3 | Change detection (compatible con Angular 22) |
| @types/node | 24.19.4 | Tipos de Node 24 |
| qrcode | 1.5.x | QR TOTP (CommonJS; declarado en `angular.json` → `allowedCommonJsDependencies`) |
| rxjs | 7.8.x | Reactividad |

`@angular/platform-browser-dynamic` y `@angular/animations` siguen declarados por compatibilidad. Angular 22 los marca como deprecados (`platform-browser` y `animate.enter` / `animate.leave`). Retirarlos es un pendiente aparte, no parte de B4.

El schematic envolvió el encadenamiento opcional de dos plantillas (`presupuesto-form` y `presupuesto-rapido`) en `$safeNavigationMigration(...)`. Según la guía de plantillas de Angular 22, hasta esta versión `?.` devolvía `null` si el lado izquierdo era `null` o `undefined`, y desde la 22 devuelve `undefined`, igual que JavaScript. `$safeNavigationMigration` no es una función TypeScript: el compilador la usa solo para conservar el resultado `null` anterior. Hay que quitarla cuando esas expresiones no distingan `null` de `undefined`.

No hay bloque `overrides` de `@angular/*`. Esas entradas solo repetían la versión de las dependencias directas (se añadieron en `69c15df` para que un rango `^` no resolviera Angular 22 en Vercel; luego las directas pasaron a `~`). npm 11 rechaza un override que fija una versión distinta de la dependencia directa, así que cada subida obligaba a editar dos sitios. En B4 se quitó el bloque. No había overrides de `cross-spawn`, `tar`, `hono`, `glob` ni `@hono/node-server`. `npm ls` de `@angular/core`, `common`, `compiler`, `router`, `forms`, `platform-browser` y `service-worker` resuelve una sola **22.3.2**. Node sigue en **24.22.1** (Angular 22 acepta `^24.15.0`) y Vitest en **4.1.x** (no se sube a 5). Los 77 componentes quedan en `ChangeDetectionStrategy.Eager` y HTTP sigue con `withXhr()`. `strictTemplates` sigue en `true`.

## Cambios aplicados en P0 (2026-12-04)

| Componente | Antes | Después |
|------------|-------|---------|
| Spring Boot (parent) | 4.1.2 | 4.1.3 |
| Maven Wrapper | 3.9.9 | 3.10.2 |
| Imagen de build Vercel | maven:3.9-eclipse-temurin-21-alpine | maven:3.10.2-eclipse-temurin-21-alpine |
| jjwt (api/impl/jackson) | 0.12.6 | 0.13.0 |
| ZXing (core/javase) | 3.5.3 | 3.5.4 |
| OpenPDF | 1.3.32 | 3.0.7 (P0.1) |
| ArchUnit | 1.4.1 | 1.5.1 |
| Angular core y paquetes alineados | 21.2.25 | 21.2.27 |
| Angular CLI / build | 21.2.28 | 21.2.32 |
| Angular compiler-cli | 21.2.25 | 21.2.27 |
| jsdom | 29.0.1 | 29.1.1 |
| tslib | 2.8.1 | 2.9.1 |
| zone.js | 0.15.1 | 0.16.3 |
| @types/node | 24.12.0 | 24.19.4 |
| GitHub Actions | checkout v4 / setup-java v4 / setup-node v4 / dependency-review v4 | checkout v7 / setup-java v6 / setup-node v7 / dependency-review v5.0.1 |
| Dependabot Maven | `/AppGestion/api` | `/AppGestion` (parent + módulo) |

Después de P0 se aplicaron B1 (Testcontainers 2.0.5), B2 (Spring Boot 4.2.0) y B4 (Angular 22.3.2, TypeScript 6.0.3 y ngx-translate 18.1.0). Siguen sin actualizarse: OpenPDF 4.x (exige Java 25), Stripe, Bucket4j y `googleauth`. Vitest no se sube a 5 ni TypeScript a 7. Los bloqueos de Dependabot de esas fases siguen en `.github/dependabot.yml`; este cambio no los retira.

## Cierre P0 — FASE A (2026-12-04)

### A1. OpenPDF 3.0.7 (P0.1) — riesgo mitigado

**Migración aplicada:** OpenPDF **1.3.32 → 3.0.7** ([release](https://github.com/LibrePDF/OpenPDF/releases/tag/3.0.7), publicada el 2026-11-30). La 2.4.1 no llegó a commitearse en esta rama; el diff neto de `api/pom.xml` es 1.3.32 → 3.0.7. Se renombraron los imports de los 6 ficheros afectados (`com.lowagie.*` → `org.openpdf.*`); un `grep` global no encuentra referencias a `com.lowagie`. La 3.0.0 introdujo dos cambios de ruptura: el paquete `org.openpdf` y **PDF 2.0 como versión por defecto**. La aplicación fija **PDF 1.7** en un único helper (`PdfWriterFactory`) para conservar compatibilidad con lectores antiguos.

**Motivo:** el proyecto partía de 1.3.32 (la 2.4.1 no llegó a commitearse en esta rama). Esa línea no recibió los backports de seguridad de 3.0.7, que incluye validación del byte range de firmas, cadenas PKIX y respuestas OCSP/TSA; rechazo de JPEG 2000 truncados y límites en fuentes, WMF y predictores PNG; límites de recursión/ciclos en parser, xref, renderer y extracción de texto; rechazo de DOCTYPE y entidades externas en XFA/`XmlParser`; escape de enlaces en `HtmlWriter`/`HtmlBookmarks`; y correcciones de cifrado, `PdfSmartCopy` y renderer.

**Uso en AppGestion:** OpenPDF se usa solo para **generar** PDFs (`FacturaPdfService`, `PresupuestoPdfService`, `FiscalPdfService`, `PdfLogoHelper`). No se leen PDFs externos, no se firman PDFs, no se usa HTML→PDF, no se incrustan adjuntos y no hay QR en los PDFs. Los logos pasan por `LogoImageValidator` (PNG/JPEG/GIF, 4000 px por lado, 8 MP, lectura de cabecera) y `EmpresaService` limita el Base64 a 400 KB.

**Evidencia de la migración (2026-12-04):**

- `mvn dependency:tree` antes/después: solo cambia la línea de OpenPDF (`1.3.32` → `3.0.7`); no aparecen dependencias transitivas nuevas. Ficheros: `%TEMP%\api-dependency-tree-before.txt` y `%TEMP%\api-dependency-tree-after.txt`.
- PDFs de referencia antes/después en `%TEMP%\pdf-before\` y `%TEMP%\pdf-after\`: factura normal, factura con logo, factura ANULADA con logo, presupuesto con logo y modelo 303. Los cinco conservan páginas, imágenes y texto; el presupuesto solo difiere en la hora de generación. La cabecera pasa de `%PDF-1.5` a `%PDF-2.0` y el tamaño de los PDFs de factura no cambia (los 68 bytes de diferencia son la versión y el xref).
- PDFs con la versión fijada a 1.7 en `%TEMP%\pdf-after17\`: los cinco empiezan por `%PDF-1.7` y conservan **tamaño, páginas, imágenes y texto** respecto a `pdf-before` (normalizando la hora del presupuesto).
- `PdfVersion17Test` (3 tests): factura, presupuesto y modelo 303 empiezan por `%PDF-1.7`, se abren con `PdfReader` y conservan contenido y número de páginas.
- `PdfLogoVariantesTest` (8 tests): PNG con alpha, PNG entrelazado, JPEG progresivo, JPEG CMYK, GIF y PNG de 4000×2000 (8 MP) generan un PDF válido con el logo incrustado; un PNG con cabecera válida y cuerpo truncado se omite sin romper el PDF (sin 500); una imagen de 4001 px se rechaza en el validador.
- `.\mvnw.cmd -B clean verify`: **681 tests, 0 fallos, 6 skipped** (673 previos + 8 nuevos de logo; los 6 omitidos no cambian).
- No hay renderizador de PDFs en la máquina (sin Python/Pillow, ImageMagick, Poppler ni Ghostscript): la comparación fue de bytes, páginas, imágenes y texto extraído, no visual. Queda recomendada una revisión visual manual de los PDFs de `%TEMP%\pdf-after\`.

**Versión PDF:** OpenPDF 3.0.7 emite **PDF 2.0** por defecto. La aplicación fija **PDF 1.7** en `PdfWriterFactory.crear(...)`, que llama a `writer.setPdfVersion("1.7")` inmediatamente después de `PdfWriter.getInstance(...)` y antes de `document.open()`. Se usa la sobrecarga con `String`: la variante `setPdfVersion(PdfWriter.PDF_VERSION_1_7)` **no** cambia la cabecera en 3.0.7 (solo escribe `/Version /1.7` en el catálogo y el lector sigue viendo 2.0). `PdfVersion17Test` verifica la cabecera `%PDF-1.7`, la lectura con `PdfReader` y el contenido/páginas de factura, presupuesto y fiscal.

**Riesgo:** **MITIGADO**, no eliminado. La librería sigue procesando imágenes y texto controlados por usuarios autenticados; los límites (400 KB, 4000 px, 8 MP, validación de cabecera) y la ausencia de parsing de PDFs externos reducen la superficie, pero no se ha ejecutado un escáner CVE completo del backend ni una comparación visual automatizada.

### A2. Maven Wrapper

- `AppGestion/mvnw` estaba en **CRLF** y sin bit ejecutable. Se convirtió a **LF**, se añadieron `mvnw text eol=lf` y `*.cmd text eol=crlf` a `.gitattributes`, y se marcó **100755** en el índice con `git update-index --chmod=+x AppGestion/mvnw`.
- `./mvnw -v` ejecutado en **Git Bash/MSYS** local: **OK** (Maven 3.10.2, Java 21.0.12.1). No es una prueba Linux real; el CI ejecuta `./mvnw -v` en `ubuntu-latest` antes de los tests y fallará si el wrapper no arranca.
- No hay WSL, Docker ni shell POSIX nativo en la máquina; la validación Linux queda pendiente de la primera ejecución de CI.

### A3. Dockerfile.vercel

- El tag `maven:3.10.2-eclipse-temurin-21-alpine` existe en Docker Hub (consultado el **2026-12-04**; digest `sha256:78ee9a821e803c2d2f85d9e7c78a1c0bf462c0a2c81beb3d1f36118a102521ed`, el mismo que `3.10-eclipse-temurin-21-alpine`).
- `Dockerfile.vercel` se fijó a ese tag exacto.
- **No se pudo construir la imagen**: Docker no está instalado. Queda pendiente de validar en el preview de Vercel; no se desplegó.

### A4. Dependabot y security updates

La documentación oficial indica que `ignore` puede afectar a version updates y security updates. En concreto, `ignore.versions` **sí** se aplica a security updates; `ignore.update-types` **solo** afecta a version updates (confirmado por el equipo de Dependabot en [github/docs#24966](https://github.com/github/docs/issues/24966)). Por eso:

- se eliminaron todos los `versions` de los bloqueos P1/P2;
- Spring Boot usa `semver-minor` + `semver-major` (bloquea 4.2+, permite parches 4.1.x);
- OpenPDF, Testcontainers, Stripe, Bucket4j, `@ngx-translate/*`, Vitest y jsdom usan `semver-major`;
- TypeScript usa `semver-major` (5.9.x permitido, 6.x bloqueado);
- `@angular-devkit/architect` y `build-webpack` usan `semver-minor` + `semver-major` porque 0.22xx es un minor en 0.x;
- `@types/node` mantiene `semver-major` por la línea Node 24; no es un bloqueo P1/P2;
- cada bloqueo P1/P2 lleva `TODO(P1)` o `TODO(P2)` para retirarlo al abrir la fase.

Con esto, un security update de una dependencia bloqueada **sigue generando PR** (Dependabot lo trata como security update, no como version update). No se ha ejecutado Dependabot en GitHub; la configuración solo está validada como YAML.

### A5. CI

- Tags verificados en GitHub: `actions/checkout@v7`, `actions/setup-java@v6` y `actions/setup-node@v7` existen. `actions/dependency-review-action@v5` **no existe**; se fijó a **`v5.0.1`** (última estable, publicada el 2026-11-17).
- Backend CI usa `./mvnw -v` y `./mvnw -B -f api/pom.xml verify` en `ubuntu-latest`, por lo que valida el wrapper en Linux.
- Se añadió un guard que falla si `PostgresFlywayValidationTest` no genera informe, ejecuta menos de 2 tests o tiene `skipped > 0`. El runner de GitHub incluye Docker, así que el test debe ejecutarse; **no se ha ejecutado CI todavía**, por lo que la confirmación real queda pendiente.
- Se añadió `aquasecurity/trivy-action@v0.36.0` (tag `v0.36.0` verificado) sobre `AppGestion`, formato tabla, severidad HIGH/CRITICAL, `ignore-unfixed`, `continue-on-error: true`. No requiere NVD API key. No se ha ejecutado localmente; queda pendiente de CI.

### A6. Node y TypeScript

- TypeScript está en **5.9.3**; Angular 21 exige `>=5.9 <6.0`. **No se usa `^6.0`**.
- Node local de la validación del árbol de trabajo: **24.19.0**, por debajo del mínimo `>=24.22.1` (`.nvmrc`/`.node-version`: 24.22.1). `npm install` emitió `EBADENGINE`. Los **349 tests** del árbol de trabajo (48 archivos, con las 6 specs de dashboard sin commitear, 29 casos) se ejecutaron con ese Node y **no son equivalentes a CI**. La validación del estado commiteado en worktree limpio se ejecutó con **Node 24.22.1**: **42 archivos, 320 tests**, 0 fallos; CI usa `node-version-file: AppGestion/.nvmrc`.

## CI/CD y controles de seguridad

- **GitHub Actions:** `actions/checkout@v7`, `actions/setup-java@v6`, `actions/setup-node@v7`, `actions/dependency-review-action@v5.0.1`.
- **Backend CI:** `./mvnw -v`, `./mvnw -B -f api/pom.xml verify` (sin `-Dapi.version=1.44`; el workaround se retiró en B1 porque docker-java 3.7.1 negocia la API del runner), guard de `PostgresFlywayValidationTest` y escaneo Trivy informativo (`aquasecurity/trivy-action@v0.36.0`).
- **Frontend CI:** `npm ci`, `npm run build`, `npm test -- --watch=false`, auditoría de producción bloqueante (`npm audit --omit=dev --audit-level=high`) y auditoría completa informativa (incluye dependencias de desarrollo).
- **Dependabot:** Maven apunta a `/AppGestion` para cubrir el parent de Spring Boot y el módulo `api`; también vigila npm, Docker y GitHub Actions. Los bloqueos P1/P2 usan `ignore.update-types` (no `versions`) para no silenciar security updates; cada bloqueo lleva su TODO para retirarlo al abrir la fase.
- **SCA backend:** Dependabot (actualizaciones de seguridad), `dependency-review-action` en pull requests y Trivy informativo en CI. No se añadió OWASP Dependency-Check en P0 porque requiere clave de API del NVD y una ejecución programada que aún no está validada; queda como mejora P1.

## Vulnerabilidades conocidas (2026-12-04)

- `npm audit --omit=dev`: **0 vulnerabilidades** en dependencias de producción.
- `npm audit` completo en P0: **11 avisos de desarrollo** (10 moderados, 1 alto), concentrados en el toolchain de Angular CLI (`tar`, `minimatch`, `glob`, `pacote`, `sigstore`).
- `npm audit` completo en B4 (2026-12-06, tras `npm ci` con Angular 22.3.2): **0 vulnerabilidades**.
- Backend: no se ejecutó un escáner CVE completo en P0; no debe interpretarse la ausencia de avisos como ausencia de vulnerabilidades. Los controles activos son Dependabot, `dependency-review` y el Trivy informativo añadido a CI (aún no ejecutado).
- OpenPDF está en 3.0.7 (P0.1); el riesgo residual se considera **mitigado**, no eliminado; ver A1.

## Validación ejecutada en P0

| Comprobación | Resultado |
|--------------|-----------|
| `npm install` | OK. Aviso local de engine porque la máquina tiene Node 24.19.0 y el proyecto exige `>=24.22.1`; CI usa `.nvmrc` 24.22.1. |
| `npm run build` | OK. Se mantienen los warnings preexistentes de presupuesto de bundle y SCSS. |
| `npm test -- --watch=false` (estado commiteado) | OK con Node 24.22.1: **42 archivos, 320 tests**, 0 fallos en worktree limpio. El árbol de trabajo con las 6 specs de dashboard sin commitear (29 casos, fuera de P0) da 48 archivos/349 tests con Node 24.19.0. |
| Artefactos PWA | Generados `ngsw-worker.js`, `ngsw.json` y `manifest.webmanifest`; no probados en navegador ni en Vercel. |
| `.\mvnw.cmd -B clean verify` (Windows) | OK: **684 tests, 0 fallos, 6 skipped** (673 previos + 11 tests nuevos: 8 de logo y 3 de versión PDF). Spring Boot 4.1.3, Maven 3.10.2, OpenPDF 3.0.7 y PDF 1.7. |
| `./mvnw -v` (Git Bash/MSYS) | OK: Maven 3.10.2, Java 21.0.12.1. No es una prueba Linux real. |
| `./mvnw -v` en Linux/CI | **No ejecutado**: no hay WSL/Docker/shell POSIX nativo; el CI lo ejecutará en `ubuntu-latest`. |
| PDFs | Tests de contenido de factura y presupuesto, 8 tests de variantes de logo y 3 tests de versión PDF 1.7 ejecutados y correctos. PDFs antes/después y antes/after17 comparados por tamaño, páginas, imágenes y texto. |
| Auth/JWT | Tests de login, JWT, TOTP y seguridad ejecutados y correctos con jjwt 0.13.0. |
| PostgreSQL/Flyway real | **No ejecutado localmente**: `PostgresFlywayValidationTest` se omite porque Docker no está disponible. CI tiene un guard que exige su ejecución; pendiente de la primera ejecución real. |
| Docker/Vercel | **No ejecutado**: Docker no está instalado; no se construyó la imagen ni se desplegó. Tag de Docker Hub verificado. |
| Dependabot | Configuración validada como YAML; **no ejecutada en GitHub**. |
| Trivy | Paso añadido a CI; **no ejecutado localmente** ni todavía en CI. |
| Servicios externos | **No validados**: Stripe, Google Auth, correo/Resend y IA no se ejercitaron contra servicios reales. |

Los 6 tests omitidos son preexistentes: 2 por Docker ausente, 1 por dependencia estacional (abril-junio), 1 por falta de `APP_AI_EVAL_GEMINI`, 1 por una decisión fiscal pendiente y 1 por un campo de IVA aún no expuesto en `FacturaRequest`. El total sube de 673 a 684 por los 11 tests nuevos de P0.1 (8 de logo y 3 de versión PDF); los omitidos no cambian.

## Pendientes por fase

### P1

- OpenPDF 4.x cuando el proyecto migre a **JDK 25** (4.0 exige Java 25); 3.0.7 y el pin a PDF 1.7 ya están aplicados en P0.1. No se empieza B3 (JDK 25) en B4.
- Quitar, en un cambio aparte, los puentes `spring-boot-starter-classic`, `spring-boot-starter-test-classic` y `spring-boot-jackson2`. No forma parte de B2 ni de B4.
- Pasar los componentes de `ChangeDetectionStrategy.Eager` a `OnPush`, y HTTP de `withXhr()` a Fetch, cuando se decida. B4 los conserva a propósito.
- Evaluar OWASP Dependency-Check con clave NVD y ejecución programada.
- Retirar en Dependabot los `ignore` de Angular, TypeScript y ngx-translate que ya no corresponden a una migración pendiente.
- Volver a activar, en un cambio aparte, los diagnósticos `nullishCoalescingNotNullable` y `optionalChainNotNullable` en `frontend/tsconfig.app.json` y `frontend/tsconfig.spec.json`. El schematic de Angular 22 los dejó en `suppress`.
- Retirar, en un cambio aparte, `@angular/animations` (deprecado a favor de `animate.enter` y `animate.leave`) y `@angular/platform-browser-dynamic` (deprecado a favor de `@angular/platform-browser`).
- Atribuir el aumento del bundle inicial de 1,22 MB a 1,26 MB. El build de B4 mide 1,26 MB y supera el presupuesto de 1,00 MB en 263,98 kB. No se ha desglosado el diff contra el artefacto de Angular 21, así que el origen de esos ~40 kB queda pendiente antes de tocar el presupuesto.

### P2

- Stripe Java 25 → 34 estable (salto mayor y validación de webhooks).
- Bucket4j moderno (`bucket4j_jdk17-core` 8.23.0).
- Sustituir o actualizar `googleauth` (sin releases desde 2020).
