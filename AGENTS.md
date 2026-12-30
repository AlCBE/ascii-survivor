# AGENTS.md — Estándar de Ingeniería, Calidad y Testing

Este documento está dividido en dos partes:
- **Parte A (Estándar Global):** Reglas reutilizables en cualquier proyecto profesional (.NET + Angular).
- **Parte B (Reglas del Proyecto):** Configuración, arquitectura, estilo 8-bit y reglas de dominio específicas de **ASCII SURVIVOR**.

---

# PARTE A — ESTÁNDAR GLOBAL (REUTILIZABLE)

## 1. Arquitectura y Diseño

1. **Clean Architecture estricta (Backend .NET)**:
   - `Domain`: Cero dependencias externas. Entidades, Value Objects, enums, excepciones y reglas puras de negocio.
   - `Application`: Solo referencia a `Domain` (y librerías puras de aplicación como `FluentValidation`). Casos de uso, DTOs, validadores e interfaces de puertos/repositorios.
   - `Infrastructure`: Implementa las interfaces de `Application` (DB, ORM, Dapper, caché, correo, integraciones externas).
   - `Api`: Orquesta DI, endpoints/controllers, middlewares, autenticación/autorización, SignalR y background workers.
2. **Arquitectura Frontend (Angular moderno)**:
   - Usar exclusivamente `Standalone Components`, inyección con `inject()` y estado reactivo con `Signals` (evitar `NgModules` nuevos y suscripciones sin limpieza).
   - Organización estándar:
     - `src/app/core/`: Infraestructura transversal (guards, interceptores, servicios singleton globales).
     - `src/app/data-access/`: Servicios HTTP, modelos/DTOs de API y estado compartido por dominio.
     - `src/app/shared/`: Componentes, pipes y directivas reutilizables sin lógica de dominio.
     - `src/app/features/`: Pantallas por dominio con archivos separados (`*.page.ts/.html/.scss`), `presenter/` para pantallas con lógica compleja, `models/`, `*.mother.ts`, `*.page.spec.ts` y `*.integration.spec.ts`.
     - `src/testing/mothers/`: Object Mothers compartidos.
3. **Clean Code y Modularidad (evitar código monolítico)**:
   - **Funciones cortas y cohesivas:** métodos chicos, con una sola responsabilidad, poca anidación y uso de *early returns* (evitar bloques `if/else` profundos).
   - **Sin duplicación (DRY):** extraer helpers o parametrizar variantes en lugar de copiar/pegar lógica.
   - **Prohibido código monolítico / God Classes:** no concentrar múltiples casos de uso en un único servicio o controlador gigante; dividir por caso de uso en backend (`Application`) y por feature/presenter/motor en frontend (`features/`).
   - **Nombres con intención y cero valores mágicos:** nombres claros de dominio, sin abreviaturas crípticas ni *magic numbers/strings* sueltos.
   - **Comentarios con criterio:** comentar el *porqué* de decisiones no obvias; no explicar el *qué* si el código ya es claro.
   - **Errores explícitos:** no silenciar excepciones ni usar `catch` vacíos; fallar con excepciones de dominio o respuestas HTTP consistentes.
4. **Principios SOLID (con pragmatismo)**:
   - **S (Single Responsibility):** cada clase, caso de uso y componente tiene una única razón para cambiar.
   - **O (Open/Closed):** extender comportamientos mediante nuevas implementaciones o estrategias sin modificar lógica ya probada.
   - **L (Liskov Substitution):** toda implementación de una interfaz debe respetar su contrato sin lanzar excepciones inesperadas ni romper invariantes.
   - **I (Interface Segregation):** preferir interfaces pequeñas y específicas antes que interfaces genéricas gigantes.
   - **D (Dependency Inversion):** `Application` depende únicamente de abstracciones/interfaces, nunca de implementaciones concretas de `Infrastructure`.
   - **Pragmatismo (sin sobre-ingeniería):** crear interfaces únicamente para límites externos, I/O o estrategias intercambiables (DB, caché, reloj, notificaciones); no crear interfaces innecesarias para DTOs, entidades, validadores ni helpers puros.

---

## 2. Reglas Estrictas de Testing

### 2.1 Patrón Object Mother
- Usar el patrón **Object Mother** tanto en .NET (`tests/*/Mothers/*Mother.cs`) como en Angular (`src/testing/mothers/*.mother.ts` y `features/*/*.mother.ts`).
- Cada método factory debe devolver **instancias nuevas** en cada llamada y aceptar **overrides parciales** para personalizar solo los campos relevantes de cada prueba.

### 2.2 Nomenclatura y Estructura
- Nomenclatura obligatoria de tests: `Metodo_Escenario_ResultadoEsperado`.
- Estructura obligatoria en tres bloques: `// Arrange`, `// Act`, `// Assert`.

### 2.3 Calidad, Comportamiento y Determinismo
- **Testear comportamiento, no implementación:** verificar resultados observables (valor/DTO retornado, estado persistido en DB, salida en DOM, estado del motor de juego) y no llamadas internas acopladas a la implementación.
- **Tests 100% deterministas (cero *flaky tests*):**
  - Prohibido usar `Thread.Sleep` o `Task.Delay` fijos para sincronizar procesos asíncronos; usar señales/eventos con timeout acotado.
  - No acoplar lógica sensible al tiempo o azar a `DateTime.UtcNow`/`Random` directos cuando requiera pruebas deterministas; inyectar `TimeProvider` o abstracciones de reloj/RNG.
  - Cada test debe aislar su estado y poder ejecutarse en cualquier orden.
- **Tests de regresión:** todo bug corregido debe incluir un test que lo reproduzca antes del fix y valide la solución.

### 2.4 Tests de Integración Reales (prohibido falsearlos)
- En `IntegrationTests` está **prohibido** usar `EF Core InMemory` o mockear repositorios/servicios internos.
- Ejecutar contra una **base de datos relacional real**: SQLite relacional en memoria con `PRAGMA foreign_keys = ON` o SQL Server LocalDB de test.
- Ejecutar el **pipeline HTTP completo** (`WebApplicationFactory`: Routing, Middlewares, JWT real, FluentValidation, EF Core / Dapper).
- Solo se permite sustituir fronteras externas de red.
- **Matriz mínima de seguridad:** todo endpoint protegido debe probar explícitamente sin token (`401`), rol insuficiente (`403`) y rol autorizado (`200`/`201`).

### 2.5 Separación de Tests en Frontend (Angular)
- **Unitarios (`*.spec.ts`):** `Presenter`, motor de juego puro (colisiones, oleadas, evoluciones, stats), servicios de `data-access/`, `Guards`, `Interceptors` y helpers/pipes puros.
- **Integración de feature (`*.integration.spec.ts`):** `Page` + `Presenter` + `Service` + `HttpTestingController` validando interacción real en DOM, requests HTTP y renderizado de estados/errores.

### 2.6 Alcance Mínimo por Cambio
- Toda funcionalidad nueva en `Application` y en el motor de juego debe incluir sus **tests unitarios** (camino feliz + casos borde y reglas críticas).
- Todo endpoint nuevo en `Api` debe incluir su **test de integración** end-to-end.

---

## 3. Reglas de Coverage y Quality Gates

- **Medir Line + Branch Coverage:** no basta con cubrir el camino feliz; las bifurcaciones críticas (seguridad, anti-cheat, evoluciones, validaciones de dominio, manejo de errores) deben cubrir sus ramas.
- **Prohibido el coverage cosmético:** nunca agregar tests sin assertions reales únicamente para inflar métricas.
- **Exclusiones legítimas:** excluir del cálculo de cobertura `Migrations/`, `Program.cs` (wiring de DI), DTOs/records sin lógica y código autogenerado.
- **Umbrales mínimos (Quality Gate en CI):**
  - **Backend (.NET):** **≥ 85%** en `Domain` y `Application`.
    ```bash
    dotnet test backend/AsciiSurvivor.sln --collect:"XPlat Code Coverage"
    ```
  - **Frontend (Angular):** **≥ 80%** en `core/`, `data-access/`, `presenter/` y motor de juego (`engine/`).
    ```bash
    cd frontend && npm test -- --no-watch --coverage
    ```
- **Automatización:** `.github/workflows/ci.yml` debe ejecutar build, tests y verificación de coverage en cada push/PR, fallando el pipeline si no se cumplen los umbrales.

---

## 3.5 Reglas de Git y Documentación de Commits

- **Commits atómicos y reversibles:** cada cambio lógico (feature, fix o refactor) debe ir en su propio commit limpio que compile y pase tests, permitiendo rollback seguro (`git revert` / `git checkout`).
- **Formato obligatorio (Conventional Commits + cuerpo detallado):**
  - Primera línea: `<tipo>(<alcance>): <resumen conciso>` (`feat`, `fix`, `refactor`, `test`, `chore`, `docs`).
  - Cuerpo obligatorio con lista detallada (`- ...`) describiendo todos los cambios realizados, incluso arreglos pequeños de errores, y la verificación ejecutada (build/tests/coverage).
- **Registro obligatorio de errores (`docs/BUGS_AND_ISSUES_LOG.md`):** todo bug detectado (en pruebas, simulacros o uso real) debe registrarse en `docs/BUGS_AND_ISSUES_LOG.md` (en la sección de pendientes al detectarse, y movido a solucionados con causa raíz, solución y test de regresión al corregirse).
- **Notas de Parche y versionado sincronizados:** todo cambio visible para jugadores debe actualizar `APP_VERSION` (`frontend/src/app/core/app-version.ts`), `frontend/package.json` y agregar su entrada correspondiente en `PATCH_NOTES` (`frontend/src/app/core/patch-notes.ts`).
- **Flujo de ramas `dev` → `main` (ahorro de créditos de Netlify):**
  - Trabajar, commitear y hacer `git push origin dev` siempre sobre la rama **`dev`** (respaldo en GitHub sin disparar deploys de producción en Netlify).
  - **Prohibido hacer merge o `git push` a `main` automáticamente:** solo pasar `dev` → `main` y pushear a `origin/main` cuando el usuario confirme explícitamente que quiere publicar una nueva versión en producción (y sin abrir Pull Requests innecesarios que disparen Deploy Previews).

---

# PARTE B — REGLAS ESPECÍFICAS DEL PROYECTO (ASCII SURVIVOR)

## 4. Estructura y Stack de ASCII SURVIVOR

- **`backend/`**: Solución .NET 9 (`backend/AsciiSurvivor.sln`):
  - `src/AsciiSurvivor.Domain` (entidades de jugador, partidas/runs, power-ups, catálogo, validación anti-cheat).
  - `src/AsciiSurvivor.Application` (casos de uso de auth, meta-progresión, envío/validación de runs, rankings).
  - `src/AsciiSurvivor.Infrastructure` (EF Core para escrituras/migraciones + Dapper para leaderboards/reportes sobre SQLite en memoria en dev o SQL Server LocalDB; `HybridCache`/`IMemoryCache`).
  - `src/AsciiSurvivor.Api` (JWT + Refresh Tokens con roles `Jugador` y `Admin`, SignalR Hub para récords y leaderboard en vivo, `BackgroundService` con `Channel<T>`, Serilog).
  - `tests/AsciiSurvivor.UnitTests` y `tests/AsciiSurvivor.IntegrationTests`.
- **`frontend/`**: Angular 22 con **estética 2D estilizada nocturna (estilo *20 Minutes Till Dawn*)** usando estrictamente la paleta de 5 colores (`#252130`, `#2B3346`, `#57705D`, `#F3D7BF`, `#F2506E` en `src/styles.scss`), Canvas 2D de alto rendimiento (60–120 FPS, `NgZone.runOutsideAngular`, iluminación nocturna radial, separación de hordas), sonido retro opcional con Web Audio API y `proxy.conf.json` hacia `/api` y `/hubs`.
- **`docs/GAME_BALANCE_GUIDE.md`**: Biblia matemática de balanceo, presupuestos de poder (*Power Budgets*), curva de dificultad justa y checklist de validación para nuevo contenido.
- **`docs/PIXEL_ART_STYLE_GUIDE.md`**: Biblia de dirección de arte pixel-art y reglas obligatorias para generación con Nano Banana (paleta estricta de 5 colores, densidad de píxeles, plantillas de prompts, post-proceso de cuantización y QA artístico).
- **`docs/BUGS_AND_ISSUES_LOG.md`**: Registro vivo obligatorio de todos los errores detectados (solucionados y pendientes).
- **`docs/GAME_REFERENCES.md`**: Referencias de diseño (*Vampire Survivors*, *20 Minutes Till Dawn* y *Disfigure*).
- **`docs/PROJECT_MEMORY.md`**: Memoria técnica del proyecto para continuidad entre PCs.
- **`docs/VampireSurvivors_Reglas_y_Mecanicas.txt`**: Referencia histórica de mecánicas de juego.
- **`README.md`**: Documentación de portafolio, arquitectura e instrucciones.
- **`.github/workflows/ci.yml`**: Pipeline CI de build, tests y coverage.

## 5. Reglas de Dominio Propias de ASCII SURVIVOR

1. **Paleta estricta de 5 colores y alto rendimiento (60–120 FPS):**
   - Toda la UI y el Canvas deben respetar la paleta: `#252130` (noche), `#2B3346` (pizarra/suelo), `#57705D` (bosque/barra de XP/invocaciones), `#F3D7BF` (héroe/balas/gemas de XP/luz cálida) y `#F2506E` (peligro/corazones/ojos/telegrafiado).
   - El loop de renderizado debe ejecutarse fuera de Change Detection de Angular y evitar asignaciones innecesarias por frame.
2. **Mecánicas estilo *20 Minutes Till Dawn* (solo Armas con Pasiva Única, sin sistema de Personajes):**
   - Control **Twin-Stick** (PC y móvil): movimiento suave + apuntado 360° y disparo, con **cargador de munición y recarga (`R`)** y leve reducción de velocidad al disparar.
   - **Cuenta regresiva hasta el amanecer (`20:00 → 00:00`)** y vida en **Corazones discretos** (renderizados con `<app-dawn-icon name="heart" />`).
   - **Identidad en las Armas:** no existe selector de personajes separado; cada arma incorpora su propia pasiva única desde el segundo 0, su debilidad táctica y (al implementarse) evoluciones de arma.
   - **Árboles de mejoras y sinergias** + Tomos de Jefe + **Meta-progresión** con Runas permanentes **reembolsables al 100% gratis**.
3. **Validación Anti-Cheat obligatoria en `Domain`:**
   - Toda partida (`Run`) enviada al backend debe validarse contra reglas de coherencia (duración vs nivel alcanzado, enemigos derrotados y oro obtenido) antes de acreditar oro o publicar en el Leaderboard global.
4. **Roles del sistema:**
   - `Jugador`: jugar, guardar partidas, comprar/reembolsar Power-Ups, consultar su historial y el Leaderboard.
   - `Admin`: acceso total + endpoints administrativos (auditoría de partidas marcadas por anti-cheat, balance de catálogo).
5. **Sin dependencia de Docker en desarrollo local:**
   - En desarrollo local, la persistencia soporta `SqliteInMemory` (por defecto para pruebas rápidas) y SQL Server LocalDB (`MSSQLLocalDB`).

## 6. Reglas Obligatorias de Balanceo y Dificultad Justa

Todo contenido nuevo de jugabilidad (armas, mejoras, sinergias, evoluciones, enemigos, oleadas o jefes) **debe validar obligatoriamente** las fórmulas y límites definidos en [docs/GAME_BALANCE_GUIDE.md](docs/GAME_BALANCE_GUIDE.md):

1. **Principio Rector (Divertido, Desafiante, Justo, No Tedioso y Satisfactorio):**
   - Arranque ágil desde el segundo 0 (pasiva del arma activa de inicio, primer Level-Up rápido) y curva de pacing en 4 actos con breves valles de respiro tras jefes/cercos.
   - **Escalar dificultad por comportamiento y decisiones, NO por "esponjas de HP":** usar patrones espaciales (cercos, flanqueo, tiradores, élites prioritarios) y obligar a equilibrar el Triángulo de Build (Limpieza de horda, Daño a Jefes y Control/Movilidad).
   - **Piso exigente + Permiso para "Romper la Run" (*God Run*):** evitar exploits de 1 sola carta, pero permitir que un combo completo (Arma + Sinergia + Evolución Nvl 15 + ★ Ascensión) desate un pico ofensivo glorioso en late-game manteniendo 60–120 FPS.
   - **Postura Firme con Brecha Segura:** quedarse quieto sosteniendo posición debe ser viable si tu build limpia/empuja a tiempo creando un margen respirable para esquivar ataques telegrafiados cuando haga falta.
2. **Justicia Absoluta en Combate y Proyectiles Esquivables (Cero "Sopa de Balas"):**
   - Todo ataque rápido, disparo en abanico o embestida debe telegrafiarse en `#F2506E` al menos **`0.45s – 0.85s`** antes del impacto (mira fija durante el aviso).
   - Hitbox de daño del jugador más pequeña que su sprite visual (`~75–80%`), invulnerabilidad post-golpe (`≥ 1.0s`) + onda defensiva que **también borra proyectiles enemigos en `140 px`**, y **cero daño propio (*self-damage*)** en armas explosivas.
   - **Prohibido saturar la pantalla con balas inesquivables:** máx. `25%` de tiradores por oleada (`≤ 12` activos), tope duro `≤ 16` proyectiles comunes simultáneos (`≤ 26` con Jefe), director de fuego escalonado (`≥ 0.22s` entre disparos comunes), sin disparos a quemarropa (`≥ 115 px`), velocidad de orbes comunes `135–165 px/s`, pasillos de escape `≥ 48 px` y reducción `-70%` de disparo de tiradores comunes durante Jefes.
3. **Presupuestos de Poder (*Power Budgets*) y Antipenalización:**
   - Todo arma nueva debe caer en su corredor de **DPS sostenido** (incluyendo recarga: `48–85 DPS` según perfil de riesgo/alcance/auto-apuntado), tener una debilidad clara y pasiva única.
   - **Regla elemental obligatoria:** el daño elemental (Rayo, Fuego, Explosión) usa **daño base propio de la rama + escala acotada del daño total del disparo (`damage × projectilesPerShot`)** — nunca escalar solo por 1 perdigón individual (evita penalizar a la Escopeta o armas lentas).
   - **Mejoras sin trampas:** escalado aditivo dentro de la misma estadística, sin efectos que tarden minutos en notarse, y descripciones explícitas.
4. **Límites Duros (*Hard Caps*) e Invariantes Testeados:**
   - `reloadTime ≥ 0.28s`, ralentización por Escarcha `≤ 60%` (`≤ 30%` en jefes), daño `% HP máx.` en jefes `≤ 2%` con cooldown, recargas gratis / curaciones por proc siempre con cooldown interno, y velocidad jugador `≤ 390 px/s`.
   - Mantener **anti-RNG justo** (Rerolls limitados + pool inteligente sin dilución) y cubrir todo nuevo ítem del catálogo con **tests unitarios deterministas de invariantes de balance** en `engine/`.
5. **Variedad Progresiva de Enemigos y Jefes Memorables:**
   - Los enemigos deben escalar en **variedad por Acto** (nuevos arquetipos con contrajugadas claras y formaciones espaciales, nunca repetir los mismos 4 toda la partida).
   - Los **Jefes** deben ser únicos por Acto (`04:00`, `09:00`, `14:00`, `18:30`), con barra de vida fija en HUD, **2 Fases (`<50% HP`)** de patrones telegrafiados, reducción temporal de enemigos comunes durante el duelo, y **muerte satisfactoria** (hit-stop breve, onda limpia-pantalla, lluvia de XP `#F3D7BF`, Tomo elegible y valle de respiro de `10s`).
6. **Bichos Especiales Raros (Sub-Jefes de Reliquia) y Ascensiones de Sinergia:**
   - Aparición muy rara (`1–2` máx. por partida de 20 min, nunca antes de `02:30`, incentivada por limpieza activa) con dificultad justa de Sub-Jefe (`35–45%` HP de Jefe, `TTK 6–11s`, aviso visual + flecha direccional en `#F3D7BF` y patrones telegrafiados).
   - Sus drops normales son **Reliquias Únicas de alivio táctico** (hacen más llevadera la oleada sin romper el balance global); además, si el jugador ya desbloqueó una Sinergia, pueden otorgar el drop mítico exclusivo **Sinergia Ascendida** (máx. `1` por partida, salto notable `+75–110%` en esa sinergia respetando *Hard Caps* y 60–120 FPS).

---

## 7. Reglas Obligatorias de Diseño Visual e Iconografía

Toda pantalla, componente, modal, tarjeta, texto visible y efecto del Canvas debe cumplir este estándar para mantener coherencia visual absoluta en PC, Android e iOS:

1. **Paleta Nocturna Estricta de 5 Colores (Prohibido introducir colores externos):**
   - Usar únicamente los 5 tokens definidos en `frontend/src/styles.scss` (y sus constantes espejo en `canvas-renderer.ts`):
     - `--dawn-void` (`#252130`): fondo principal, noche profunda, texto invertido sobre badges claros/carmesí y sombras sólidas estilo 2D.
     - `--dawn-slate` (`#2B3346`): paneles (`.dawn-panel`), superficies elevadas, botones base, suelo y estados vacíos/inactivos.
     - `--dawn-sage` (`#57705D`): barra de XP, metadatos secundarios, botones tácticos, bosque, invocaciones y badges de correcciones.
     - `--dawn-cream` (`#F3D7BF`): texto principal, bordes de alto contraste, héroe, balas, gemas de XP, luz cálida y ventajas positivas.
     - `--dawn-crimson` (`#F2506E`): CTA principal, corazones de vida, peligros/telegrafiados, sinergias activas, castigos/Pactos Malditos y badge `ACTUAL`.
   - Solo se permiten opacidades (`rgba(...)`) derivadas de estos 5 colores hex para overlays de modales y capas translúcidas del HUD. **Prohibido** añadir amarillos, verdes neón, azules, dorados o rojos ajenos a la paleta.
2. **Estandarización Iconográfica (Prohibidos los Emojis del SO y Glifos Dependientes de Plataforma):**
   - **Prohibido** insertar emojis de color nativos ni símbolos Unicode cuyo renderizado varíe según el sistema operativo (`♥`, `♡`, `★`, `✦`, `◈`, `☠`, `📖`, `⚙`, `🔊`, `🔇`, `▶`, `⏸`, `↻`, `▲`, `▼`, `✓`, `⇄`, `✥`, etc.) en plantillas HTML, catálogos visibles, botones o texto del Canvas 2D.
   - **Fuente única de verdad:** toda iconografía de interfaz debe renderizarse mediante el componente `<app-dawn-icon>` (`frontend/src/app/shared/components/dawn-icon/dawn-icon.component.ts`).
   - **Contrato para agregar nuevos íconos a `DawnIconComponent`:**
     - Grilla pixel-art fija **`viewBox="0 0 16 16"`** con **`shape-rendering="crispEdges"`**, construida solo con primitivas geométricas simples (`<rect>`, `<polygon>`) en coordenadas enteras (sin curvas realistas, degradados ni filtros pesados).
     - Coloreado exclusivo vía `fill="currentColor"` y propiedad `[tone]` (`'inherit' | 'cream' | 'crimson' | 'sage' | 'slate' | 'void'`), nunca colores hardcodeados fuera de los 5 tokens.
     - Íconos decorativos con `aria-hidden="true"`; todo botón de solo ícono debe declarar `aria-label` descriptivo.
     - Todo ícono nuevo debe registrarse en `DawnIconName` y quedar verificado en `dawn-icon.component.spec.ts`.
   - **Canvas 2D y Sprites Pixel-Art (Nano Banana):** los efectos/texto del Canvas usan primitivas geométricas y ASCII puro; toda generación de sprites pixel-art (Héroe, monstruos, jefes, armas o emblemas de cartas) con Nano Banana **debe cumplir estrictamente** [docs/PIXEL_ART_STYLE_GUIDE.md](docs/PIXEL_ART_STYLE_GUIDE.md) (referencia maestra ancla, fondo chroma `#FF00FF`, remuestreo *nearest-neighbor* sin mixels, cuantización exacta a los 5 colores, alfa binario y empaquetado en Sprite Sheets).
3. **Sistema de Diseño, Tipografía y Semántica Visual:**
   - **Tipografía:** monoespaciada única (`var(--dawn-font-mono)`), títulos y badges en mayúsculas con `letter-spacing` definido (`0.06em–0.14em`), priorizando lectura rápida en combate.
   - **Primitivas compartidas:** reutilizar siempre `.dawn-panel`, `.dawn-btn` (`--crimson`, `--sage`) y `.dawn-badge` (`--crimson`, `--sage`, `--cream`) de `src/styles.scss`; evitar redefinir botones o paneles ad-hoc por feature.
   - **Alineación ícono + texto:** todo elemento que combine `<app-dawn-icon>` y texto debe usar `display: inline-flex` (o `flex`) con alineación centrada (`align-items: center`, o `flex-start` en ítems multilínea) y `gap` consistente (`0.25rem–0.5rem`).
   - **Semántica fija por tipo de información:**
     - Ventajas / mejoras (`upside`): ícono `arrow_up` en tono `cream`.
     - Castigos / intercambios (`downside`): ícono `arrow_down` en tono `crimson` y acento carmesí.
     - Sinergias / logros: ícono `star` en tono `crimson` (o `void` sobre fondo carmesí).
     - Categorías de Tomo de Jefe: `soul` (Directo / `cream`), `tactical` (Táctico / `sage`), `skull` (Pacto Maldito / `crimson`).
4. **HUD No Invasivo, Diseño Responsivo y Presupuesto de Rendimiento:**
   - **Área de juego despejada:** el HUD es compacto, translúcido y nunca debe obstruir la zona central de combate ni los controles táctiles en móvil.
   - **Paridad Vertical / Horizontal:** toda nueva vista o modal debe soportar escritorio, móvil vertical y móvil horizontal (incluido `.arena-shell--virtual-landscape`) sin cortes ni desbordes, usando scroll interno controlado (`max-height: 88dvh–92dvh`) y distribución horizontal de cartas cuando la altura es baja.
   - **Navegación coherente en modales:** todo modal secundario (Notas de Parche, Códice, Controles) debe ofrecer cierre explícito, soporte de `Escape` jerárquico (sin reanudar la partida de golpe si se abrió desde Pausa) y no dejar teclas ni punteros trabados.
   - **Rendimiento de UI:** usar `ChangeDetectionStrategy.OnPush` en componentes de UI/modales y mantener cada archivo `.scss` dentro del presupuesto `anyComponentStyle` de `angular.json` (`< 12 kB` sin warnings en `ng build`).
5. **Organización de Assets de Personajes y Regla `Old version/`:**
   - Todo recurso gráfico de personaje vive centralizado por personaje y propósito bajo `frontend/public/characters/<personaje>/` (con subformas anidadas cuando aplique, ej. `eclipse/angel/` y `eclipse/demon/`):
     - `portrait/` → retrato PNG activo usado en runtime.
     - `icon/` → ícono PNG de cinta de selección (si aplica).
     - `sprites/` → futuros sprites PNG (los `*-sprites.ts` compilados permanecen en `frontend/src/app/features/game/rendering/`).
     - `source/` → archivos editables (`.psd`).
     - `raw/` → originales crudos (`*-raw.jpg`).
     - `Old version/` → histórico obligatorio de versiones anteriores (`*_v1.png`, `*_v2.png`, etc.).
   - **Regla obligatoria al reemplazar imágenes:** antes de sobrescribir cualquier imagen de personaje, respaldar siempre la versión saliente en su carpeta `Old version/` con sufijo incremental, sin eliminar versiones previas ni dejar duplicados sueltos en la raíz.
   - `frontend/angular.json` excluye `**/*.psd`, `**/Old version/**`, `**/raw/**` y `**/source/**` del build (`dist/` / Netlify) para mantener el deploy liviano sin sacrificar orden local.
