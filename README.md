# ASCII SURVIVOR — Till Dawn Edition

> Roguelite survival shooter 2D estilizado en el navegador (inspirado en *20 Minutes Till Dawn* y *Vampire Survivors*), construido con **Angular 22 + HTML5 Canvas 2D (60–120 FPS)** y arquitectura empresarial **.NET 9 Clean Architecture**.

---

## Paleta Visual Estricta (5 Colores)

| Color | Hex | Rol |
| :--- | :--- | :--- |
| Noche Profunda | `#252130` | Oscuridad, sombras y halo nocturno |
| Pizarra Nocturna | `#2B3346` | Suelo del mapa y superficies de UI |
| Bosque Sombrío | `#57705D` | Naturaleza, gemas XP e invocaciones |
| Luz de Linterna | `#F3D7BF` | Héroe, proyectiles, luz cálida y tipografía |
| Carmesí | `#F2506E` | Corazones (`♥`), ojos enemigos, peligro y acentos |

---

## Características Principales

- **Twin-Stick 360° (PC) + Controles Táctiles Flotantes (Móvil):**
  - **PC:** `WASD`/Flechas para moverse, **Click izquierdo** para apuntar y disparar 360°, `R` para recargar, `F` para auto-disparo, `1/2/3` para elegir mejoras, `ESC` para pausar y `F3` para indicador de FPS.
  - **Teléfono:** joysticks flotantes translúcidos renderizados en Canvas 2D (aparecen solo donde apoyás el pulgar), auto-apuntado + auto-disparo por defecto, apuntado manual 360° en la mitad derecha y botón discreto de recarga `R`.
- **4 Armas Principales:** Revólver, Escopeta (5 perdigones), Ballesta (perforante) y Subfusil Dual.
- **10 Mejoras + 3 Sinergias Automáticas:** *Tormenta de Recarga*, *Estallido Glacial* y *Descarga Espectral*.
- **Cuenta regresiva hasta el amanecer (`20:00 → 00:00`), Corazones (`♥`) y Jefes Nocturnos** con embestida telegrafiada que sueltan Tomos de Poder.
- **Optimizado para fluidez en navegador:** loop de juego fuera de Change Detection, caché de texturas (suelo, halo radial nocturno y sprites enemigos), compactación *in-place* de partículas/balas y audio retro sintetizado con Web Audio API con throttling y limpieza de nodos.

---

## Arquitectura del Monorepo

```text
AsciiSurvivor/
├── AGENTS.md                       # Estándar de ingeniería, SOLID, Clean Code, Testing y Coverage
├── .github/workflows/ci.yml        # Pipeline automático de build, tests y coverage
├── docs/                           # Diseño y mecánicas de juego
├── backend/                        # Solución .NET 9 (Clean Architecture estricta)
│   ├── AsciiSurvivor.sln
│   ├── src/
│   │   ├── AsciiSurvivor.Domain         # Reglas puras de dominio (0 dependencias externas)
│   │   ├── AsciiSurvivor.Application    # Casos de uso, DTOs, interfaces y FluentValidation
│   │   ├── AsciiSurvivor.Infrastructure # Persistencia EF Core / Dapper y servicios externos
│   │   └── AsciiSurvivor.Api            # Controllers, JWT, SignalR y BackgroundService
│   └── tests/
│       ├── AsciiSurvivor.UnitTests      # Tests unitarios + tests de fronteras Clean Architecture
│       └── AsciiSurvivor.IntegrationTests # Tests HTTP reales con WebApplicationFactory
└── frontend/                       # Angular 22 (Standalone Components + Signals + Vitest)
    └── src/app/
        ├── core/                   # Infraestructura transversal
        ├── data-access/            # Servicios HTTP y modelos de API
        ├── shared/                 # Utilidades compartidas
        └── features/
            ├── home/               # Menú principal (Page + Presenter + Specs)
            └── game/               # Motor determinista (engine/), renderer 2D, audio y HUD
```

---

## Cómo Ejecutar en Local

### Frontend (Angular 22)
```bash
cd frontend
npm install
npm start
```
Abrí `http://localhost:4200/` en el navegador.

### Backend (.NET 9)
```bash
dotnet run --project backend/src/AsciiSurvivor.Api --launch-profile http
```
Escucha en `http://localhost:5259` (conectado mediante `frontend/proxy.conf.json`).

---

## Tests y Cobertura (Quality Gates)

- **Backend (.NET 9 + xUnit):**
  ```bash
  dotnet test backend/AsciiSurvivor.sln --collect:"XPlat Code Coverage"
  ```
- **Frontend (Angular 22 + Vitest + v8 Coverage):**
  ```bash
  cd frontend
  npm run build
  npm test -- --no-watch --coverage
  ```

---

## Roadmap
- [x] **Sprint 1:** Monorepo Clean Architecture (.NET 9) + Angular 22 + `AGENTS.md` + tests de arquitectura.
- [x] **Sprint 2:** Motor jugable 2D estilizado (*Till Dawn Edition*), paleta de 5 colores, sinergias, optimización 60 FPS y soporte móvil no invasivo.
- [ ] **Sprint 3:** Backend `.NET 9` completo: JWT + Refresh Tokens (`Jugador` / `Admin`), Tienda de Runas permanentes con reembolso 100%, validación Anti-Cheat en `Domain`, Leaderboard Global con Dapper + `HybridCache` y récords en vivo por **SignalR**.
