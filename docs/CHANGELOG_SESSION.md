# CHANGELOG_SESSION.md — Bitácora de Cambios por Push (Rama `dev`)

> **Propósito:** Registro cronológico claro de todos los cambios implementados y pusheados en **`origin/dev`** desde `a942240` (`v0.8.1`), manteniendo **`origin/main`** intacto hasta orden explícita de publicación.

---

## Push 1 — `v0.9.0` (`dfe55c1`) — Personajes jugables: Ishamel y Mago Errante
- **Selector de personajes** en pantalla inicial (`2 personajes × 4 armas = 8 combinaciones`), propagando `?hero=` hacia `GamePage` / `GamePresenter` / `GameEngine`.
- **Ishamel (*Aliento Dracónico*):** balas-dragón con `100%` daño de bala (incluyendo rebotes y perforación) y estelas lineales de fuego en suelo con `100%` Daño de Invocación (`MAX_FIRE_TRAIL_SEGMENTS = 72`, CD `0.35s`).
- **Mago Errante (*Ciclo Elemental*):** cada `4.5s` (aviso `0.7s`, sin repetir el anterior) lanza Fuego, Escarcha, Rayos rebotantes o Raíces de Naturaleza (`#57705D`, inmoviliza comunes `1.2s` + fatiga `2.5s`; solo slow `0.6s` CD `4.0s` en Jefes).
- **Arte temporal pixel-art** en `hero-character-renderer.ts` (3 frames `25×30` de Ishamel y retratos busto `32×32` en la paleta oficial de 5 colores; pendiente regenerar retrato de Ishamel con Nano Banana cuando vuelva cuota).
- **Fix `[FIXED-20]`:** separación suave entre hordas ahora omite entidades con `rootTimer > 0` para que los enemigos enraizados queden anclados; test de reubicación aislado con `'ishamel'`.
- **Entorno PC:** instalado Node.js `v24.22.3` (`OpenJS.NodeJS.24`), `npm.cmd ci` (`304` paquetes), author local `AlCBE`.
- **Verificación:** `26/26` archivos, **`139/139` tests OK** (`All: 88.56% Lines / 81.69% Branch`), `npx.cmd ng build` (`0` warnings/errores).

---

## Push 2 — `v0.10.0` (`cb5125c` + `370d809`) — Dash estilo *Hades*, Dificultad y 13 Ramas

### Commit 1 (`cb5125c`) — Dash táctico, proyectiles rápidos y fixes de escalado
- **Dash estilo *Hades*** (`Espacio` / `Shift` / botón móvil `D`): `1` carga base, CD `4.5s` (**Hard Cap `≥ 2.4s`**), impulso `0.18s` (`~120 px`), `0.22s` i-frames que no se cortan al disparar y ecos automáticos de Fuego, Escarcha y Rayo.
- **Nuevos Tomo/Pacto de Dash:** *Tomo del Paso Espectral* (`+1` carga, CD `4.8s`) y *Pacto de la Sombra Veloz* (`-35%` CD, `+25%` daño `1.5s` al esquivar orbe en i-frames, `-1 ♥` máx.).
- **Dificultad más exigente:** orbes comunes `+28%` (`eyebat 198 px/s`, `cultist 182 px/s`), cadencia `+15%` (`3.3s / 2.85s`) y director `0.19s` (telegrafiados `0.45s/0.60s` intactos).
- **Fix `[FIXED-21]`:** `Burn DoT` (`+25%` bonus vs `rootTimer > 0`) y `Chispa Viva` (SMG) ahora escalan con `elementalDamageMultiplier`; `computeDirectTomeWeight()` reconoce `player.heroId` (`ishamel` / `mage`); estela base de Ishamel `8 → 10`.
- **HUD:** indicador compacto `DASH` y estela/aro de i-frames en Canvas (paleta oficial).

### Commit 2 (`370d809`) — 3 Familias, 13 Ramas, 52 Cartas y 18 Sinergias
- **3 familias reales (`weapon / elemental / summon`)** en `upgrade-system.ts` con pesos orgánicos (`2.6×` rama activa, `3.5×` sinergia, `4.2×` sinergia+activa, `×1.5` familia hermana, `×1.35` afinidad suave de héroe).
- **Escalado real en ramas existentes:** `INVOCACIONES` (`+15/+20/+15/+25% = +75%` daño invocación) y `RAYO`/`FUEGO`/`ESCARCHA` (`+8% T1 / +6% T2 / +12% T3` daño elemental + `+5%` prob. estado en T2a).
- **3 nuevas ramas universales (`12` cartas):**
  - **Progenie Dracónica** (*Huevo Dracónico, Aliento Abrasador, Escamas de Brasa, Dragón Ancestral*).
  - **Lanzas del Vacío** (*Dagas Errantes, Coro de Almas, Eco Depredador, Cosecha Espectral*).
  - **Naturaleza** (*Semilla de Espinas, Zarzas Secas, Brote Venenoso, Selva Nocturna*).
- **6 nuevas sinergias `T1/T2` (`18` totales, cero pares duplicados):** *Aliento Compartido*, *Pira Dracónica*, *Andanada Espectral*, *Eco de Rebote*, *Zarzas Ardientes* y *Conductor Nocturno*.
- **3 nuevos Tomos/Pactos de Jefe (`19` totales):** *Tomo de la Doble Corona*, *Pacto de la Legión Hambrienta* y *Pacto del Crisol Elemental*.
- **Visuales y docs:** cría dragón y dagas orbitales en `hero-character-renderer.ts`, caché de data URL de retratos, fallback `<app-dawn-icon>` para los 21 IDs nuevos sin tile PNG aún, `GAME_BALANCE_GUIDE.md` y `PATCH_NOTES` (`v0.10.0`).
- **Verificación + simulacro masivo (`320` partidas reales):** `26/26` archivos, **`142/142` tests OK** (`All: 87.63% Lines / 80.18% Branch`), `npx.cmd ng build` (`0` warnings/errores). En 320 partidas: `52/52` cartas, `18/18` sinergias, `19/19` Tomos y **`0` errores/overflows/NaNs**.

---

## Push 3 — `v0.11.0` — 4 Jefes Únicos de 2 Fases, Barra en HUD y Foco de Invocaciones
- **4 Jefes únicos con 2 Fases (`<50% HP`)** y ventanas vulnerables (`0.9–1.2s`) en `boss-patterns.ts` (mismo sprite por ahora):
  1. `04:00` — **El Vigía Abisal** (abanico `5` orbes ↔ embestida; Fase 2: doble abanico cruzado + `3` Ojos Errantes).
  2. `09:00` — **El Coloso de Espinas** (salto sísmico `0.75s` + anillo `8` orbes ↔ embestida lateral; Fase 2: doble embestida).
  3. `14:00` — **La Tejedora del Eclipse** (`3` zonas de maldición con salida `≥ 120°` ↔ teletransporte + `4` Sombras; Fase 2: espiral).
  4. `18:30` — **Heraldo de la Noche** *(Jefe Final)* (cruz ↔ doble embestida ↔ espiral; Fase 2: cruz + `2` maldiciones + espiral).
- **Barra de Jefe fija en el HUD** (nombre, `F1/F2`, `VULN` durante pausa vulnerable y marca visual del `50%`) y zonas de aviso `#F2506E` en Canvas (`hazardZones`).
- **Muerte memorable:** *hit-stop* (`0.22s`), onda que limpia orbes/maldiciones, lluvia de gemas `#F3D7BF`, Cofre de Jefe y valle de respiro `10s` (`-25%` spawn; `-35%` durante duelo).
- **Balance de Jefes e Invocaciones:** invocaciones (`Espíritu`, `Cría Dragón`, `Dagas Errantes`) priorizan al Jefe vivo en rango; `bossLevelScale: 0.12 → 0.07`; `Eco Depredador: +35% → +55%` vs Jefes/Brutos (`+35%` vs estados).
- **Fix `[FIXED-22]`:** `spawnMinion()` fija `shootTimer = kind === 'eyebat' ? 2.4 : 0` (evita disparos instantáneos al invocar `eyebat`s en Fase 2), anillo de gemas del Jefe a `96 px` alrededor del cofre y `.boss-hud-*` movido a `styles.scss` (elimina warning `12 kB` de `game.page.scss`).
- **Verificación + simulacro masivo (`320` partidas reales `v0.11.0`):**
  - `npm.cmd test -- --watch=false --coverage`: `27/27` archivos, **`145/145` tests OK** (`All: 86.66% Lines / 79.51% Branch`; `engine: 90.37% / 82.15%`, `game presenter: 90.16%`, `home presenter: 94.44%`, `settings: 97.05%`).
  - `npx.cmd ng build`: exit `0`, **`0` warnings / `0` errores** (`initial: 369.45 kB`, `game-page: 190.51 kB`, `styles: 3.07 kB`).
  - `320` partidas (`2` héroes × `4` armas × `4` estilos × `10` runs): `52/52` cartas, `18/18` sinergias, `19/19` Tomos, **`0` errores/overflows/NaNs**. `TTK` Jefe Final (`18:30`): **`summon_focus` `17.4s–23.9s` (`90–100%` win)**, `elemental_focus` `27.4s–41.2s` (`80–100%` win), `weapon_focus` `14.6s–43.2s` (`80–100%` win), `hybrid_all` `26.3s–38.9s` (`50–100%` win).
- **Pendiente opcional (arte):** regenerar retrato busto plano de Ishamel + tiles `32×32` nuevos en `dawn-icons-32.png`, y diseños propios para los 4 Jefes.

---

## Push 4 — `v0.11.1` — Arte Pixel-Art de Ishamel, Balas-Dragón y Quemado (5 Colores)
- **Nuevo módulo `ishamel-sprites.ts`** (grids nativos `1:1` de Nano Banana post-procesados a escala exacta `8×8`, alfa binario, `0` mixels) usando **estrictamente los 5 colores oficiales** (`#252130`, `#2B3346`, `#57705D`, `#F3D7BF`, `#F2506E`):
  - **Ishamel (`30×37`, 3 frames):** caminata con sombra `#2B3346` en el cabello, pies alineados exactamente a `hero_0` (`dy = 23 - 35×2 = -47 px`) y bloque de ojos/cejas del frame `0` (`y=9..13, x=15..23`) fijado en los 3 frames para eliminar parpadeo lateral.
  - **Bala-dragón (`41×32`, 3 frames):** aleteo `[0,1,2,1]` a escala `1×`, dithering `#F2506E`/`#2B3346` en membranas de alas (mantiene legible el ala trasera sobre el suelo `#2B3346` sin salir de los 5 colores) y corrección vertical (`scale(1, -1)`) al disparar hacia la izquierda.
  - **Quemado en suelo (`38×24`, 3 frames):** llamas animadas estampadas a escala `1×` (opacidad `0.72 * lifeRatio`, máx. `4` por segmento) sobre la marca de ceniza y riel carmesí.
- **Limpieza y caché:** `hero-character-renderer.ts` reutiliza `HeroCharacterSpriteCache.getFrame()` y mantiene fallback geométrico si no hay `<canvas>`.
- **Tests:** agregado test de invariantes en `hero-character-renderer.spec.ts` (paleta estricta de 5 colores en las 3 familias de frames, dimensiones uniformes, ojos fijos al caminar y flip del dragón hacia la izquierda).
- **Versionado:** `APP_VERSION`, `frontend/package.json` y `PATCH_NOTES` sincronizados a `v0.11.1`.
- **Verificación:** `27/27` archivos, **`146/146` tests OK** (`All: 86.71% Lines / 79.70% Branch`; `ishamel-sprites.ts: 100%`, `engine: 90.37% / 82.15%`, `rendering: 88.19% / 81.14%`), `npx.cmd ng build` exit `0` (`0` warnings / `0` errores, `Initial: 378.22 kB`, `game-page: 190.51 kB`, `styles: 3.07 kB`).

### Hotfix `v0.11.2` (`[FIXED-23]`) — Visibilidad nocturna de balas-dragón y llamas
- **Causa:** `drawBullets` y `drawFireTrails` quedaban debajo de `drawNightHaloFast` (`rgba(37,33,48,0.86)`), haciendo desaparecer el dragón al salir del halo central en `~0.25s`.
- **Solución:** `drawEmissiveDragonBullets` y `drawFireTrailsEmissive` en `canvas-renderer.ts` dibujados encima del velo nocturno y debajo de `drawEnemyBullets` (`#F2506E` enemigo siempre prioritario), aleteo `11 → 16` FPS, halo ígneo discreto y camino continuo secuencial (`computeTrailNodeState`, nodos fijos cada `16 px`: llama viva → media → pequeños fueguitos → suelo carbonizado caliente `0.34s` → suelo normal) en los 5 colores oficiales.

---

## Push 5 — `v0.11.2` + `v0.12.0` — Visibilidad Nocturna de Ishamel y Grimorio + Hechizos del Mago Errante (5 Colores)
- **Ishamel (`v0.11.2` / `[FIXED-23]`):**
  - `drawEmissiveDragonBullets` y `drawFireTrailsEmissive` renderizados **encima** del velo nocturno (`0.86`) y **debajo** de `drawEnemyBullets` (mantiene los orbes enemigos `#F2506E` siempre prioritarios).
  - Aleteo del dragón `11 → 16` FPS + halo ígneo discreto (`#F2506E`/`#F3D7BF`).
  - Secuencia progresiva por nodo fijo (`16 px`, `computeTrailNodeState` en `hero-character-renderer.ts`): `fuego vivo continuo → llama media → pequeños fueguitos → suelo carbonizado caliente (0.34s) → suelo normal`, apagándose estrictamente del inicio al final sin deslizamiento ni corte brusco.
- **Mago Errante (`v0.12.0`):**
  - **Nuevo módulo `mage-sprites.ts`** (`18` sprites nativos `1:1` de Nano Banana, alfa binario, `0` mixels, estrictamente los **5 colores oficiales** `#252130`, `#2B3346`, `#57705D`, `#F3D7BF`, `#F2506E`):
    - **Grimorio flotante** (`GRIMOIRE_CLOSED`, `GRIMOIRE_FLIP_A/B`, `GRIMOIRE_OPEN`) sobre el hombro trasero — **cero colisión** con el pentagrama del *Revólver* en los pies (`hy + 16, r = 36 px`), el *Escudo Sagrado* (`r = 29 px`) ni la recarga (`R`).
    - **4 hologramas elementales + círculo mágico** (`HOLO_FIRE`, `HOLO_FROST`, `HOLO_LIGHTNING`, `HOLO_NATURE`, `CHANNEL_CIRCLE`): aviso visual `MAGE_ELEMENT_TELEGRAPH_SECONDS: 0.7 → 1.15s` (cooldown total `4.5s` intacto).
    - **Animaciones híbridas de los hechizos:**
      - **Llamarada (`isFireball`):** 3 cometas `FIREBALL_FRAMES` rotando con estela carmesí (*As bajo la Manga* y huracán de *Escopeta* intactos).
      - **Escarcha:** lanzas `FROST_SHARD_FRAMES` cayendo en `0.28s` + grieta radial `FROST_CRACK` en el suelo.
      - **Tormenta / Rayo:** conserva intactos los arcos dinámicos `drawDivineBolt()` y el *Castigo Divino* rojo (`isDivineStrike`), suma `BOLT_DIAG`/`BOLT_STAR` en impactos y `BOLT_PILLAR` crema solo en el primer golpe de la *Tormenta* del Mago (`isMageStorm?: boolean` en `LightningArcState`).
      - **Raíces del Pantano:** brote progresivo desde el centro en `0.25s` (provisional procedural hasta que se renueve la cuota Nano Banana para la Lámina 2).
  - **Onda de lanzamiento:** `pushMageCastBurst()` emite un aro `shockwave` en el grimorio al disparar cualquiera de los 4 elementos.
- **Tests:** nuevos invariantes y pruebas en `hero-character-renderer.spec.ts` (`18` sprites en estrictos 5 colores, todas las fases del grimorio y 4 hologramas, `drawFireballBullet`, `drawFrostZoneSprite`, `computeTrailNodeState` secuencial y `drawFireTrailsEmissive`).
- **Versionado y documentación:** sincronizados `APP_VERSION`, `frontend/package.json`, `PATCH_NOTES` (`v0.11.2` y `v0.12.0`), `docs/BUGS_AND_ISSUES_LOG.md` y `docs/CHANGELOG_SESSION.md`.
- **Pendiente opcional (arte — cuota Nano Banana `429`):** Lámina 2 (sprites de Raíces del Pantano + etapas de apagado pixel-art de Ishamel), retrato busto plano de Ishamel, tiles `32×32` faltantes en `dawn-icons-32.png` y diseños propios de los 4 Jefes.

---

## Push 6 — `v0.12.1` — Fix de Drops de XP / `Super-Gema` (`[FIXED-24]`) y Sprites In-Game en Selección
- **Fix de XP y `Super-Gema` (`[FIXED-24]`):**
  - `combat-balance.ts`: `MAX_GEMS: 95 → 140`.
  - `game-engine.ts`: al morir un Jefe con el suelo lleno, los `140 XP` (`10 × 14`) se fusionan vía `mergeOverflowGem()` en vez de perderse; al fusionar, si la `superGem` está a `> 380 px` se acerca al punto de baja (tope `300 px`); en `updateGems()`, cualquier `superGem` abandonada a `> 520 px` se acerca a `300 px` hacia su dirección para que nunca quede perdida fuera de pantalla.
  - Test de regresión en `game-engine.spec.ts`: `step_JefeYComunConSueloLlenoASeiscientosPx_NoPierdeXpYAcercaSuperGema`.
- **Menú de selección provisional con modelos in-game (`2×`):**
  - `home.page.ts/.html/.scss`: **Mago Errante** renderiza `hero_0` de `dawn-entities.png` (`50×60 px`, `image-rendering: pixelated`).
  - `hero-character-renderer.ts`: `getPortraitDataUrl('ishamel')` devuelve `ISHAMEL_SPRITE_FRAMES[0]` (`60×74 px`; bustos `ISHAMEL_PORTRAIT_GRID` / `MAGE_PORTRAIT_GRID` conservados para futuro arte).
- **Versionado y docs:** `APP_VERSION`, `frontend/package.json`, `PATCH_NOTES` (`v0.12.1`) y `docs/BUGS_AND_ISSUES_LOG.md`.
- **Verificación:**
  - `npm.cmd test -- --watch=false --coverage`: **`27/27` archivos, `151/151` tests OK** (`All: 86.51% Líneas / 79.33% Ramas`, `engine: 90.16% / 81.94%`, `rendering: 87.71% / 80.11%`, `home: 90.22%`).
  - `npx.cmd ng build`: exit `0` (`0` warnings / `0` errores, `Initial: 408.74 kB`, `game-page: 191.40 kB`).
  - **20 simulaciones reales de 20 min (`10 kite + 10 roam`, ambos héroes × 4 armas):** **`wins = 16/20`**, **`errors = 0`**, **`bossXpLost = 0`**, **`worstSuperGemDist = 520 px`** (antes `1,713 px`), **`worstDropGap = 5.8s`**, niveles promedio **`min 4 = 13.4` · `min 10 = 20.9` · `min 15 = 24.3` · `final = 25.9`** (victorias `Nvl 27–28`).

---

## Push 7 — `v0.13.0` — Menú Principal Estilo *Till Dawn* (2 Pasos, Opciones y Códice)
- **Pantalla de título limpia (`view === 'title'`, `100dvh`):** `TILL DAWN EDITION`, estado de API (en dev), logo `ASCII SURVIVOR` con sombra carmesí, brasas CSS en estrictos 5 colores, botón focal **`JUGAR`** y barra secundaria **`NOTAS DE PARCHE`**, **`OPCIONES`** y **`RAMAS Y MEJORAS`**.
- **Pantalla de equipamiento (`view === 'loadout'`, 2 columnas):** tarjetas compactas de **2 personajes** (`hero_0` y `ISHAMEL_SPRITE_FRAMES[0]` a `2×`) + **4 armas** (`dawn-entities.png`), panel de resumen en vivo con pasivas únicas y grilla `DMG / CARG / CAD / PROY`, botón **`VOLVER`** y CTA **`ENTRAR A LA NOCHE`** hacia `/play?hero=...&weapon=...`.
- **Modal `OPCIONES` y volumen persistido:** `ChiptuneSoundService` añade `volume` (`0..1`, default `0.8`), `setVolume()`, `setMuted()` y persistencia en `localStorage` (`ascii_survivor_audio_v1`); controles táctiles reutilizan `TouchSettingsService` (`FLOTANTE / FIJO / LIBRE`, invertir joysticks y restablecer).
- **Modal `RAMAS Y MEJORAS`:** contador dinámico **`13 RAMAS · 18 SINERGIAS`** (`HomePresenter.branchCount` / `synergyCount`), envolviendo `BuildCodexPanelComponent`.
- **Calidad de vida:** persistencia local de última combinación (`ascii_survivor_last_loadout_v1`) y atajos `Enter`/`Esc` limpiados vía `DestroyRef`.
- **Tests y versión:** `home.integration.spec.ts` actualizado al flujo de 2 pasos, nuevo `chiptune-sound.service.spec.ts`, `APP_VERSION`, `frontend/package.json` y `PATCH_NOTES` sincronizados a `v0.13.0`.
- **Verificación:**
  - `npm.cmd test -- --watch=false --coverage`: **`28/28` archivos, `156/156` tests OK** (`All: 86.69% Líneas / 79.36% Ramas`, `core: 100%`, `engine: 90.16% / 81.94%`, `game/presenter: 90.16%`, `home: 92.66%`, `home/presenter: 95.00%`).
  - `npx.cmd ng build`: exit `0`, **`0` warnings / `0` errores** (`Initial: 426.45 kB`, `game-page: 187.16 kB`, `styles: 3.07 kB`).

---

## Push 8 — `v0.13.1` — Menú Demoníaco sin Recuadros y Mapa Gótico Vivo en Movimiento
- **Fondo vivo del mapa real (`HomeMapBackdropComponent`):** renderiza `drawGothicGround` en `<canvas>` a pantalla completa fuera de `NgZone`, caminando suavemente por el santuario, ruinas, velas, círculos arcanos y grietas (`computeMenuCameraPosition`, `~16–31 px/s`), con luz de farol suave, viñeta oscura, `18` brasas en la paleta de 5 colores y soporte para `prefers-reduced-motion`.
- **Botones de texto demoníacos sin recuadros:** reemplazados los botones encuadrados del menú principal, cabecera, modales y `ENTRAR A LA NOCHE` por tipografía transparente con sombra carmesí/vacío, alas sigilo CSS (`clip-path`, cero emojis/Unicode), resplandor y subrayado rúnico en hover/foco/activo; tarjetas de héroe/arma suavizadas con borde inferior carmesí al seleccionarse.
- **Tests y versión:** nuevo `home-map-backdrop.component.spec.ts`, aserción del canvas en `home.integration.spec.ts`, y `APP_VERSION`, `frontend/package.json` y `PATCH_NOTES` sincronizados a `v0.13.1`.
- **Verificación:**
  - `npm.cmd test -- --watch=false --coverage`: **`29/29` archivos, `159/159` tests OK** (`All: 86.83% Líneas / 79.51% Ramas`, `core: 100%`, `engine: 90.20% / 82.05%`, `home: 92.69%`, `home-map-backdrop: 98.70% / 90.00%`, `home/presenter: 95.00%`).
  - `npx.cmd ng build`: exit `0`, **`0` warnings / `0` errores** (`Initial: 445.50 kB`, `game-page: 173.93 kB`, `styles: 3.07 kB`).

---

## Push 9 — `v0.13.2` — Sprites Pixel-Art de Raíces del Pantano y Apagado Final de Ishamel
- **Naturaleza / Mago Errante (`mage-sprites.ts`, `18 → 22` sprites):** integrados **4 sprites `1:1` de Nano Banana** en estrictos `V/S/G/C` (sin carmesí residual): `ROOT_SPROUT` (`36×36`), `ROOT_FULL` (`56×42`), `ROOT_WILT` (`48×33`) a escala entera `2×` y enredadera de zarzas `ROOT_SNARE` (`38×25`) abrazando los pies de enemigos inmovilizados.
- **Apagado final del camino dracónico de Ishamel (`ishamel-sprites.ts`):** integrados **4 sprites `1:1` de Nano Banana** en estrictos `V/S/C/R` (sin salvia residual): `GROUND_BURN_MED` (`46×26`), `GROUND_BURN_SMALL` (`42×20`), `GROUND_BURN_CHAR` (`48×22`) y `GROUND_BURN_ASH` (`42×25` con humo).
- **Renderizado sin mixels (`hero-character-renderer.ts`):** `drawPixelSpriteFlipped()` elimina `fillRect` en todas las etapas primarias de raíces y apagado (manteniendo fallback solo si falta `<canvas>`), `FIRE_NODE_CHAR_SECONDS: 0.34s → 0.54s` (`char` agrietado → `ash` con humo ascendente) y piso carbonizado sincronizado con `ash` al enfriarse.
- **Documentación y versión:** nueva sección **`§4.5 Estándar Híbrido de Animaciones (Nano Banana vs. Código Procedural)`** en `docs/PIXEL_ART_STYLE_GUIDE.md`; `APP_VERSION`, `frontend/package.json` y `PATCH_NOTES` sincronizados a **`v0.13.2`**.
- **Tests:** actualizados invariantes de paleta por familia (`V/S/G/C` en raíces, `V/S/C/R` en fuego) y prueba multi-etapa en `hero-character-renderer.spec.ts`.
- **Verificación:**
  - `npm test -- --watch=false --coverage`: **`29/29` archivos, `159/159` tests OK** (`All: 86.78% Líneas / 79.55% Ramas`, `ishamel-sprites: 100%`, `mage-sprites: 100%`, `engine: 90.20% / 82.05%`, `hero-character-renderer: 75.44% / 65.47%`).
  - `npx ng build`: exit `0`, **`0` warnings / `0` errores** (`Initial: 458.59 kB`, `game-page: 173.93 kB`, `styles: 3.07 kB`).

---

## Push 10 — `v0.13.3` — Música Adaptativa con Bucle Continuo y Menú Ralentizado
- **Activo movido:** `Musica de juego.mp3` → `frontend/public/assets/audio/game-theme.mp3` (`4.54 MB`, `4:40.08`, Stereo `48 kHz` VBR), cargado en segundo plano tras la primera interacción del usuario.
- **Nuevo `MusicService` (`frontend/src/app/features/game/audio/music.service.ts`):**
  - Bucle sin saltos con 2 voces alternadas y **equal-power crossfade** (`cos/sin`, `2.0s`) entre **`04:26` → `00:11`** (intro en la 1.ª vuelta, cola final `04:36–04:40` omitida).
  - **3 modos adaptativos sobre el mismo MP3 (0 KB extra):** `menu` (`0.78×`, `lowpass 680 Hz`, reverb de catedral procedural `0.28`, `0.55×` ganancia), `combat` (`1.00×`, `20 kHz`, seco, `1.00×` ganancia) y `ducked` para `paused`/`level_up`/`chest` (`1.00×`, `950 Hz`, `0.42×` ganancia).
  - Rebasing dinámico de `playbackRate` para no desfasar el punto de crossfade al alternar entre menú y combate; volumen persistido en `localStorage` (`ascii_survivor_music_v1`, default `0.38`) y sincronizado con silencio global de `ChiptuneSoundService`.
- **Integración UI (`home.page.*` y `game.presenter.ts`):** desbloqueo en primer gesto (`pointerdown`/`keydown`), control independiente de **`MÚSICA`** (`ACTIVA/SILENCIADA` + slider) junto a **`EFECTOS`** en `OPCIONES`, y transiciones automáticas por fase (`playing → combat`, `paused/level_up/chest → ducked`, `victory/game_over/stop → menu`).
- **Tests y versión:** nuevo `music.service.spec.ts` (incluyendo simulación completa de `AudioContext`, cambio `menu → combat` y crossfade `04:26 → 00:11`), aserciones de controles de música en `home.integration.spec.ts`, y `APP_VERSION`, `package.json` y `PATCH_NOTES` sincronizados a **`v0.13.3`**.
- **Verificación:**
  - `npm test -- --watch=false --coverage`: **`30/30` archivos, `164/164` tests OK** (`All: 87.00% Líneas / 79.53% Ramas`, `music.service: 92.47% / 76.85%`, `home: 93.22%`, `engine: 90.20% / 82.05%`, `game/presenter: 90.19%`).
  - `npx ng build`: exit `0`, **`0` warnings / `0` errores** (`Initial: 470.80 kB`, `game-page: 174.23 kB`, `styles: 3.07 kB`).

---

## Push 11 — `v0.13.4` — Rebalanceo de Dificultad, Hordas más Densas y Bruto más Rápido (sin Sabueso)
- **Curva global de HP media-alta (`combat-balance.ts`):** `calculateEnemyHpScale` pasa de `1 + 0.22m + 0.018m²` a **`1 + 0.25m + 0.032m²`** (`min 0: 1.00×`, `min 5: 3.05×`, `min 10: 6.70×`, `min 15: 11.95×`, `min 20: 18.80×`).
- **Jefes sin triple apilamiento:** se conservan `baseHp: 480` y `bossLevelScale: 0.07`; solo con la nueva curva global los Jefes ya suben **`+16%` (`04:00`) → `+32%` (`09:00`) → `+42%` (`14:00`) → `+48%` (`18:30`)** de HP real.
- **Oleadas y Bruto (`wave-spawner.ts` + `game-engine.ts`):** `MAX_ENEMIES: 110 → 125`, piso de intervalo `0.26 → 0.20s`, `batchSize = 4` después de `12:00` (con tope `MAX_ENEMIES`) y **`brute.speed: 52 → 60 px/s`**.
- **Sin Sabueso (`hound`):** queda documentado en `docs/REPORTE_ENEMIGOS_Y_BALANCE.txt` junto con los enemigos pendientes de `GAME_BALANCE_GUIDE.md` y el ajuste opcional de `BOSS_HP_MULTIPLIER` (se podaron todos los cambios ya aplicados).
- **Tests y versión:** actualizados `wave-spawner.spec.ts`, `balance-invariants.spec.ts`, `GAME_BALANCE_GUIDE.md`, `APP_VERSION`, `frontend/package.json` y `PATCH_NOTES` a **`v0.13.4`**.
- **Verificación:**
  - `npm test -- --watch=false --coverage`: **`30/30` archivos, `164/164` tests OK** (`All: 87.01% Líneas / 79.50% Ramas`, `engine: 90.20% / 81.98%`, `wave-spawner: 92.59% / 87.17%`, `rendering: 87.57% / 80.19%`).
  - `npx ng build`: exit `0`, **`0` warnings / `0` errores** (`Initial: 471.69 kB`, `game-page: 174.30 kB`, `styles: 3.07 kB`).
