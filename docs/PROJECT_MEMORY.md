# PROJECT_MEMORY.md — Memoria Técnica y Guía Completa de ASCII SURVIVOR

> **Propósito de este archivo:** Servir como memoria viva y mapa completo del proyecto para poder retomarlo desde cualquier PC o desde una nueva conversación de desarrollo, entendiendo **qué se construyó**, **por qué se tomó cada decisión técnica** y **qué sigue a continuación**.
>
> Este documento complementa a [AGENTS.md](../AGENTS.md) (reglas de ingeniería, Clean Code, SOLID, testing, coverage, commits y balance), a [GAME_BALANCE_GUIDE.md](GAME_BALANCE_GUIDE.md) (fórmulas matemáticas de balanceo y dificultad justa), a [BUGS_AND_ISSUES_LOG.md](BUGS_AND_ISSUES_LOG.md) (registro de bugs solucionados y pendientes) y a [GAME_REFERENCES.md](GAME_REFERENCES.md) (referencias de diseño: Vampire Survivors, 20 Minutes Till Dawn y Disfigure).

---

## 1. Resumen y Visión del Proyecto

**ASCII SURVIVOR — Till Dawn Edition** es un proyecto de portafolio profesional que combina:
- Un **juego roguelite survival shooter 2D jugable en navegador** (PC y teléfono) inspirado en **20 Minutes Till Dawn** y **Vampire Survivors**.
- Una arquitectura **Full-Stack empresarial** en **Angular 22 + .NET 9 Clean Architecture** con tests unitarios, tests de integración reales, control de cobertura y CI/CD automático.

### Stack Técnico
- **Backend:** ASP.NET Core **9.0**, Clean Architecture estricta (`Domain`, `Application`, `Infrastructure`, `Api`), `FluentValidation`, `EF Core` (escrituras/migraciones) + `Dapper` (rankings/reportes), `HybridCache`/`IMemoryCache`, `SignalR`, `Channel<T>` + `BackgroundService`, `Serilog`, `xUnit`.
- **Frontend:** **Angular 22** (Standalone Components, `inject()`, `Signals`, zoneless), **HTML5 Canvas 2D**, **Web Audio API** (sonido retro sintetizado sin archivos `.mp3`), **Vitest + `@vitest/coverage-v8`**.
- **CI/CD y Hosting:**
  - **GitHub Actions** ([.github/workflows/ci.yml](../.github/workflows/ci.yml)): compila y corre tests + coverage de `.NET 9` y `Angular 22` (Node 24) en cada push/PR a `main`.
  - **Netlify** ([netlify.toml](../netlify.toml)): deploy automático en cada push a `main` en `https://ascii-survivor.netlify.app`.

---

## 2. Identidad Visual y Paleta Estricta de 5 Colores

Todo el juego (Canvas 2D, iluminación nocturna, enemigos, partículas, joysticks táctiles, HUD y menús) respeta estrictamente estos **5 colores** definidos en `frontend/src/styles.scss` (`--dawn-*`) y `frontend/src/app/features/game/models/game.models.ts` (`DAWN_PALETTE`):

| Variable CSS | Hex | Uso en el Juego y UI |
| :--- | :--- | :--- |
| `--dawn-void` | `#252130` | Oscuridad nocturna, velo del halo de luz, contornos y fondo profundo |
| `--dawn-slate` | `#2B3346` | Suelo del mapa, tarjetas y superficies de paneles/modales |
| `--dawn-sage` | `#57705D` | Bosque/vegetación, barra de XP, invocación de espíritu y badges secundarios |
| `--dawn-cream` | `#F3D7BF` | Héroe, balas, gemas de XP (rombos luminosos), luz cálida del halo, barra de recarga, textos y joystick de movimiento |
| `--dawn-crimson` | `#F2506E` | Corazones (`♥`), ojos brillantes enemigos, proyectiles enemigos, telegrafiado de jefes, sinergias y joystick de apuntado |

---

## 3. Mapa de Arquitectura (y Equivalencia con MVC Clásico)

### 3.1 Backend (`backend/AsciiSurvivor.sln`)
Separado en **4 proyectos `.csproj` en `src/`** y **2 en `tests/`** para que el propio compilador proteja las fronteras de Clean Architecture (además verificado por tests automáticos en `CleanArchitectureTests.cs`):

| Proyecto `.NET 9` | Rol en Clean Architecture | Equivalente en MVC clásico |
| :--- | :--- | :--- |
| `src/AsciiSurvivor.Domain` | Entidades puras, constantes (`GameRules`), reglas de dominio y anti-cheat. **0 dependencias externas.** | Solo las entidades puras de `Models/` (sin EF ni HTTP) |
| `src/AsciiSurvivor.Application` | Casos de uso, DTOs (`Request`/`Response`), validadores (`FluentValidation`) e interfaces de puertos. Solo referencia a `Domain`. | DTOs/ViewModels + lógica de negocio e interfaces de `Services/` |
| `src/AsciiSurvivor.Infrastructure` | `DbContext` EF Core, repositorios, consultas Dapper, caché, hashing/JWT. Referencia a `Application`. | `Data/` + parte técnica de `Services/` |
| `src/AsciiSurvivor.Api` | Proyecto ejecutable Web API: `Controllers/`, `Program.cs`, SignalR Hub, `BackgroundService`, CORS y `appsettings.json`. | `Controllers/` + `Program.cs` (sin `Views/`) |
| `tests/AsciiSurvivor.UnitTests` | Tests rápidos de `Domain`, `Application` y reglas de arquitectura + `Mothers/`. | `UnitTests/` + `Common/Mothers/` |
| `tests/AsciiSurvivor.IntegrationTests` | Pipeline HTTP completo (`WebApplicationFactory`) contra DB relacional real (SQLite in-memory con `PRAGMA foreign_keys = ON`). Prohibido `EF Core InMemory`. | `IntegrationTests/` |

### 3.2 Frontend (`frontend/src/app/`)
Arquitectura moderna **Feature-based + `data-access/` + `Page / Presenter / Engine`**:

- `core/`: infraestructura transversal (futuros guards e interceptores JWT en Sprint 3).
- `data-access/`:
  - `health/`: verificación `/api/health` (solo activa en desarrollo).
  - `settings/touch-settings.service.ts`: estado reactivo (`Signals`) y persistencia en `localStorage` de controles táctiles.
- `shared/`: componentes y utilidades reutilizables sin lógica de dominio.
- `features/home/`: menú principal (`home.page.ts/.html/.scss`, `home.presenter.ts`, `home.mother.ts`, specs unitario e integración).
- `features/game/`:
  - `models/`: `game.models.ts` y `touch-config.models.ts`.
  - `engine/`: **lógica 100% pura sin DOM y determinista** (recibe `dt` y `Rng` inyectable):
    - `catalog.ts` (armas, mejoras y sinergias)
    - `stats-calculator.ts` (cálculo puro de estadísticas de combate)
    - `upgrade-system.ts` (opciones de Level-Up, sinergias y Tomos de Jefe)
    - `wave-spawner.ts` (oleadas y escalado de enemigos/jefes)
    - `game-engine.ts` (simulación física, disparos, recarga, colisiones, separación de hordas, cámara y victoria/derrota)
    - `touch-controls.ts` (joysticks multi-touch Flotante / Fijo / Propio + inversión de lados)
    - `orientation-controller.ts` (orientación nativa + fallback Horizontal Virtual + remapeo de coordenadas)
  - `rendering/canvas-renderer.ts`: renderizado Canvas 2D de alto rendimiento con caché de texturas.
  - `audio/chiptune-sound.service.ts`: sintetizador Web Audio API retro con throttling y limpieza de nodos.
  - `presenter/game.presenter.ts`: conecta el loop `requestAnimationFrame`, listeners nativos, orientación, audio, `TouchSettingsService` y `Signals` del HUD.
  - `game.page.ts/.html/.scss`: vista del juego, HUD, modales (Level-Up, Tomo, Pausa, Configuración Táctil, Editor *drag & drop*, Victoria/Game Over).

---

## 4. Mecánicas de Juego Implementadas

### 4.1 Armas Principales (`engine/catalog.ts`)
| Arma | Tag | Daño | Cargador | Proyectiles | Estilo |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Revólver** | `REV` | 24 | 6 | 1 | Preciso, equilibrado y recarga ágil |
| **Escopeta** | `SHG` | 14 | 3 | 5 | Abanico de 5 perdigones con fuerte knockback y screen shake |
| **Ballesta** | `XBW` | 46 | 2 | 1 | Alto daño perforante (atraviesa 3 enemigos) |
| **Subfusil Dual** | `SMG` | 11 | 24 | 1 | Cadencia extrema para barrer pantallas |

### 4.2 Mejoras (10) y Sinergias Automáticas (3)
- **Mejoras:** `Doble Disparo`, `Rebote Arcano`, `Rayo en Cadena`, `Explosión Carmesí`, `Escarcha Nocturna`, `Recarga Relámpago`, `Balas Perforantes`, `Espíritu Nocturno` (invocación orbital que dispara sola), `Corazón Oscuro` (`+1 ♥`) y `Pasos de Sombra` (velocidad + radio de imán/luz).
- **Sinergias desbloqueadas automáticamente al combinar ramas:**
  1. **Tormenta de Recarga** (`Rayo en Cadena` + `Recarga Relámpago`): al completar cada recarga caen 3 rayos alrededor del héroe.
  2. **Estallido Glacial** (`Explosión Carmesí` + `Escarcha Nocturna`): enemigos ralentizados explotan con +60% radio y daño.
  3. **Descarga Espectral** (`Espíritu Nocturno` + `Doble Disparo`): el espíritu dispara el doble de rápido y 2 proyectiles.

### 4.3 Combate, Oleadas y Condiciones de Fin
- **Cuenta regresiva:** `20:00 → 00:00` (*Victoria* al llegar a `00:00`).
- **Vida en Corazones (`♥`):** arranca en 4 corazones; al recibir daño otorga invulnerabilidad breve + onda expansiva defensiva que empuja monstruos cercanos.
- **Enemigos:** `Sombra`, `Ojo Errante` (dispara orbes carmesí), `Cultista` (dispara ráfagas), `Bruto` (tanque) y **Jefe Nocturno** cada 90s con línea punteada carmesí telegrafiada antes de embestir; al morir suelta un **Tomo de Poder**.

---

## 5. Optimizaciones de Fluidez (60–120 FPS en Navegador)

Durante el desarrollo se detectó y resolvió un cuello de botella que ralentizaba el juego al acumular habilidades. Estas optimizaciones **deben preservarse** en futuros cambios:

1. **Caché de texturas en `canvas-renderer.ts` (`DawnRenderCache`):**
   - Suelo pre-renderizado en `CanvasPattern` (`288×288`) → 1 solo `fillRect` en lugar de 400 celdas por frame.
   - Halo de luz nocturna pre-renderizado en textura de `256×256` → 1 solo `drawImage` + 4 rectángulos de borde (sin `createRadialGradient` full-screen cada frame).
   - Sprites de enemigos cacheados por `(kind, radius, normal/flash/chill)` → `drawImage` directo sin cientos de paths vectoriales por frame.
2. **Resolución nativa `1×` en Canvas** (evita relleno `4×` en pantallas HiDPI).
3. **Listeners nativos fuera del template de Angular:** `mousemove`, `mousedown`, `mouseup`, `touch*`, `keydown`, `keyup`, `resize` y `orientationchange` se adjuntan directamente con `addEventListener` en `GamePresenter`, eliminando Change Detection en cada píxel de movimiento.
4. **Throttling de HUD y pausa de renderizado:** `syncSignalsIfChanged()` solo actualiza `Signals` cuando cambia un valor discreto; mientras el juego está en pausa o modal solo dibuja 1 frame congelado.
5. **Throttling y limpieza de Web Audio:** `ChiptuneSoundService` limita la frecuencia por tipo de sonido (`55–95ms`) y ejecuta `osc.disconnect(); gain.disconnect()` en `onended`.
6. **Hot loop sin asignaciones innecesarias:** compactación *in-place* de arrays (`bullets`, `enemies`, `particles`, `floatingTexts`, `shockwaves`, `lightningArcs`), distancias al cuadrado (`dx*dx + dy*dy`) y topes limpios (`MAX_FLOATING_TEXTS = 14`, `MAX_PARTICLES = 90`).
7. **Preservación de teclas `WASD` al elegir mejoras:** `chooseUpgrade()` no borra las teclas de dirección mantenidas para no frenar al jugador.

---

## 6. Experiencia Móvil, Orientación y Separación Dev vs Producción

### 6.1 Controles Táctiles (`touch-controls.ts`, `touch-settings.service.ts`)
- **Modos disponibles** (desde **Pausa `II` → `⚙ CONTROLES TÁCTILES`**):
  - **`FLOTANTE` (por defecto):** invisible en reposo; aparece donde apoya el pulgar en cada mitad de pantalla.
  - **`FIJO`:** aros anclados muy discretos (`opacidad 0.20` en reposo, `0.56` al usarlos).
  - **`PROPIO`:** editor visual *drag & drop* (`✥ UBICAR EN PANTALLA`) donde el jugador arrastra **MOVER**, **APUNTAR** y **R** con márgenes seguros (*clamping*) y guardado independiente en `localStorage` para `landscape` y `portrait`.
- **Invertir lados (`⇄`):** intercambia izquierda/derecha entre caminar y apuntar en los 3 modos (y espeja el botón `R`).
- **Auto-apuntado + Auto-disparo:** se activan por defecto al detectar modo táctil para permitir juego fluido con 1 o 2 pulgares.

### 6.2 Orientación Automática + Botón (`orientation-controller.ts`)
- Al entrar desde móvil intenta pantalla completa + `screen.orientation.lock('landscape')` (Android).
- Si el navegador no soporta lock (ej. iOS Safari) y el teléfono está vertical, activa **Modo Horizontal Virtual** (`.arena-shell--virtual-landscape` rotado `90deg` con `position: absolute` en el HUD y remapeo exacto `(clientX, clientY) -> (clientY, physWidth - clientX)`).
- Botón `▯ VERT / ▭ HORIZ` en el HUD táctil para alternar manualmente.
- En `resize` / `orientationchange`, si el teléfono se gira físicamente, se adapta automáticamente y desactiva la rotación virtual.

### 6.3 Limpieza Visual para Usuarios Comunes
- En producción (`isDevMode() === false`), `HomePage` **no** llama a `/api/health`, **no** muestra badges de `API ONLINE/MODO LOCAL`, y reemplaza la referencia técnica por **Sinergias Descubribles**.
- En `GamePage`, el contador `FPS` está oculto por defecto y se activa/oculta con **`F3`**.

---

## 7. Cómo Retomar en Otra PC (Paso a Paso)

### Clonar e instalar dependencias
```bash
git clone https://github.com/AlCBE/ascii-survivor.git
cd ascii-survivor

# Configurar identidad local (recomendado)
git config --local user.name "AlCBE"
git config --local user.email "370260997+AlCBE@users.noreply.github.com"

# Backend (.NET 9 SDK)
dotnet restore backend/AsciiSurvivor.sln
dotnet test backend/AsciiSurvivor.sln --collect:"XPlat Code Coverage"

# Frontend (Node.js 22.22+ / 24+ / 26+)
cd frontend
npm install
npm run build
npm test -- --no-watch --coverage
```

### Ejecutar en desarrollo local
```bash
# Terminal 1 — Backend API (http://localhost:5259)
dotnet run --project backend/src/AsciiSurvivor.Api --launch-profile http

# Terminal 2 — Frontend Angular (http://localhost:4200 con proxy hacia /api y /hubs)
cd frontend && npm start
```

### Rollback seguro
Todos los cambios están en commits atómicos en `main`:
- Ver historial: `git log --oneline`
- Revertir un commit sin borrar historial: `git revert <hash>`
- Probar un punto anterior: `git checkout <hash>`

---

## 8. Estado Verificado de Tests y Cobertura (Último Commit `ff485d2`)

- **Backend:** `dotnet build` (`0` warnings/errores), `2/2` en `UnitTests` (Clean Architecture boundaries), `1/1` en `IntegrationTests` (`/api/health`).
- **Frontend:** `npm run build` (`0` warnings/errores), **12 archivos / 48 tests superados** (`3.24s`):
  - `data-access/health`: **100%** Lines / **100%** Branch
  - `data-access/settings`: **97.05%** Lines
  - `features/game/engine`: **85.62%** Lines (`touch-controls`: 95.65%, `orientation-controller`: 88.13%, `upgrade-system`: 97.01%, `wave-spawner`: 100%, `stats-calculator`: 100%, `game-engine`: 80.24%)
  - `features/game/models`: **94.73%** Lines
  - `features/game/presenter`: **87.08%** Lines
  - `features/home/presenter`: **93.33%** Lines

---

## 9. Roadmap Pendiente (Próximos Sprints)

### Sprint 3 — Backend `.NET 9` Completo (Seguridad, Meta-Progresión y Anti-Cheat)
1. **Domain (`AsciiSurvivor.Domain`):**
   - Entidades: `Jugador`, `RefreshToken`, `PartidaRun`, `RunaJugador`, `RegistroAuditoria`.
   - Regla pura **Anti-Cheat**: validar coherencia entre `duracionSegundos`, `nivelAlcanzado`, `enemigosDerrotados` y `almasObtenidas` antes de acreditar almas o publicar en el Leaderboard.
   - Regla pura de **Tienda de Runas Permanentes** con **reembolso 100% gratis**.
2. **Application + Infrastructure:**
   - Auth JWT + Refresh Tokens con roles `Jugador` y `Admin` (`POST /api/auth/register`, `/login`, `/refresh`).
   - Persistencia híbrida: `EF Core` (SQLite in-memory en dev / SQL Server LocalDB en persistente) + `Dapper` para consultas de **Leaderboard Global (Top 10)** cacheadas con `HybridCache` / `IMemoryCache`.
   - `Channel<T>` + `BackgroundService` + **SignalR Hub (`/hubs/leaderboard`)** para validar partidas en segundo plano y anunciar nuevos récords en vivo.
3. **Frontend Angular:**
   - `core/guards` (`authGuard`, `roleGuard`) y `core/interceptors/jwt.interceptor.ts`.
   - Pantallas en la misma paleta de 5 colores: **Login/Registro**, **Tienda de Runas Permanentes** (que inyecta bonus iniciales al `GameEngine`), **Ranking Global en vivo** y **Panel Admin** (auditoría de runs bloqueadas por anti-cheat).
4. **Tests y Quality Gate:**
   - Backend **≥ 85%** en `Domain` y `Application` + `IntegrationTests` reales (`401`, `403`, `200`/`201`) con SQLite relacional (`PRAGMA foreign_keys = ON`).
   - Frontend **≥ 80%** en `core/`, `data-access/`, `engine/` y `presenter/`.

### Sprint 4 — Pulido y Extras Opcionales
- Deploy del frontend en **GitHub Pages** o **Cloudflare Pages** (alternativa a Netlify sin badge flotante) y despliegue del backend `.NET 9` en tier gratuito (Render / Azure) para jugar con Leaderboard real entre amigos.
- Más personajes jugables con pasivas únicas y selección de mapas.

---

## 10. Prompt Rápido para Retomar en Otra PC o Nueva Conversación

> *"Leé `AGENTS.md` y `docs/PROJECT_MEMORY.md`. Ya tengo el repo `AlCBE/ascii-survivor` clonado. Verificá que compilen y pasen los tests actuales, y continuemos con [indicar objetivo, ej: Sprint 3 — Backend JWT, Runas y Anti-Cheat] respetando todas las reglas de `AGENTS.md` (incluyendo commits detallados)."*
