# BUGS_AND_ISSUES_LOG.md — Registro de Errores (Solucionados y Pendientes)

> **Propósito:** Mantener un historial técnico transparente de todos los bugs de jugabilidad, balance, rendimiento, UX y entorno encontrados en **ASCII SURVIVOR**, indicando cuáles ya fueron resueltos (con su causa raíz y commit) y cuáles siguen abiertos con sus soluciones propuestas.

---

## 1. Errores y Problemas Pendientes (NO Solucionados todavía)

### [OPEN-04] Badge flotante "Powered by Netlify" en el hosting público gratuito
- **Prioridad:** Baja (Estética de Deploy)
- **Síntoma:** El plan Free de Netlify inyecta un botón flotante "Powered by Netlify" sobre la web publicada.
- **Solución propuesta (opcional):** Migrar o duplicar el deploy estático del frontend a **GitHub Pages** (`.github/workflows/deploy-pages.yml`) o **Cloudflare Pages**, ambos gratuitos y sin marca de agua flotante.

---

## 2. Errores Solucionados (Historial Completo con Verificación)

### [FIXED-28] Exceso de proyectiles enemigos con Jefe (`32 > 26`) y prefijo `FASE 2:` erróneo en Fase 3 del Heraldo
- **Síntoma:** Durante duelos contra Jefes, el total de proyectiles enemigos en pantalla llegaba a `32` (superando el límite duro `MAX_BOSS_ENEMY_BULLETS = 26`); además, la transición de `Fase 3` del Heraldo mostraba `FASE 2:` delante del título.
- **Causa raíz:** `emitRangedEnemyProjectiles` en `enemy-ai-system.ts` solo verificaba el tope de proyectiles comunes (`countCommonEnemyBullets(state) < 16`) sin comprobar el total global `state.enemyBullets.length < (hasActiveBoss ? 26 : 16)`; el formateador de banner de transición anteponía `FASE 2:` a cualquier título que no contuviera `FASE 2`.
- **Solución:**
  - `enemy-ai-system.ts`: añadido el guard global `state.enemyBullets.length < (hasActiveBoss ? BALANCE_LIMITS.MAX_BOSS_ENEMY_BULLETS : BALANCE_LIMITS.MAX_COMMON_ENEMY_BULLETS)` en `emitRangedEnemyProjectiles` y preservados los títulos con `'·'` para `FASE 2` / `FASE 3` sin prefijo duplicado.
- **Verificación:** Test de regresión en `boss-patterns.spec.ts` y `maxEB = 26` exacto en **`>2,500` partidas simuladas** (`unresolved: 0`).

### [FIXED-27] Manchas en pies de `Bruto`/`Bastión`, barra verde flotante en bloqueo y charco/telegrafiado engañosos en `Lamprea Abisal`
- **Síntoma:** En `F2` y `SLAM`, `Bruto` y `Bastión` mostraban bloques oscuros bajo los pies; el `Bastión` en bloqueo mostraba una barra verde flotante sobre el escudo; `brute-strip-4f.png` contenía 3 píxeles `#F2506E` sueltos; y la explosión `leech_burst` de la `Lamprea Abisal` mostraba un aviso elíptico poco claro y dejaba un charco cuadrado en el suelo.
- **Causa raíz:** `drawStepDustFx` y rects estáticos de `SLAM` en `enemy-motion-renderer.ts` producían bloques duros; `bastion` dibujaba un rectángulo verde suelto al bloquear; el muestreo de `brute` dejó 3 puntos carmesí aislados; y `leech_burst` reutilizaba la onda circular genérica y 2 rectángulos anidados para el charco.
- **Solución:**
  - `enemy-motion-renderer.ts` y `enemy-ground-vfx.ts`: eliminados bloques de pies y barra verde flotante del `Bastión`, reemplazados por partículas pixel-art de polvo, tierra y piedras rebotando (`emitOrganicPuddle` de 16 celdas irregulares + `burstFlashes`).
  - `enemy-ai-system.ts` y `canvas-renderer.ts`: omitida la onda circular genérica para `leech_burst` y sustituido el aviso por círculo exacto `r = 60 px` con anillo progresivo, contorno punteado y 4 marcas `#F3D7BF`.
  - `brute-strip-4f.png` y `scripts/process-enemy-strip.mjs`: cerrados bolsones magenta y limpiados 3 píxeles huérfanos `#F2506E`.
  - `eclipse-weaver-strip-5f.png`: promovida la edición `(2)` del usuario (4 brazos consistentes en los 5 frames), ajustados `29` px casi-iguales a los 5 colores exactos (`0` semi-alfa) e integrada vía `boss-strip-store.ts`.
- **Verificación:** `ng build` OK y `43/43` archivos / `253/253` tests en verde (`enemy-ground-vfx.spec.ts`, `enemy-motion-renderer.spec.ts`, `enemy-strip-store.spec.ts`, `boss-strip-store.spec.ts`).

### [FIXED-26] Marco curvo de monstruos aplastado en vertical, selector móvil con scroll y escala dispar entre retratos de tarot
- **Síntoma:** En móvil vertical, los laterales de monstruos (`horde-edge-left/right.png`) se veían como columnas verticales rectas en lugar de mantener el arco curvo; el selector de personajes requería hacer scroll tanto en móvil vertical como en horizontal; e `Ishamel` lucía más grande/recta abajo que `Mago Errante`, `Aurel` y `Véspera`.
- **Causa raíz:** `@media (max-width: 640px)` forzaba `width: 32vw` con `height: 100dvh` y `object-fit: cover` sobre sprites `90×180` (`1:2`), recortando la curva interna; las alturas fijas del selector (`tarot-scene: 504px` + grillas `4×3` en vertical / `310px` + grillas apiladas en horizontal) superaban `100dvh`; e `ishamel_v3` salió con corte recto abajo y hombros `109 px` (vs `86–92 px` en los demás retratos).
- **Solución:**
  - `styles.scss`: acotado a `@media (max-width: 640px) and (orientation: portrait)` el layout `Vertical A-1` (`width: 56vw; height: auto; left/right: -16vw; object-fit: contain` + fade vertical `mask-image`), dejando horizontal intacto; elevada la especificidad de las reglas de carta en móvil (`main.home-shell.home-shell--loadout app-hero-tarot-card`) para vencer `[_ngcontent]`; añadido `env(safe-area-inset-*)` + márgenes seguros en inicio y selector; convertido cada bloque `6×2` en carrusel horizontal de 1 fila en móvil (`home.page.html`/`.ts` `scrollSlotRow` con botones pixel-art `<`/`>`); centrado absoluto de `<` en `VOLVER`; y alineada `.selector-footer-bar` con `.selector-grid` para `ENTRAR A LA NOCHE` y el sprite `ARMA EQUIPADA` sin recortes.
  - `hero-tarot-card.component.scss`: añadida normalización `--portrait-scale` (`mage 1`, `ishamel 0.86`, `aurel 1.05`, `vespera 1.07`) y movidos estilos compactos móviles a `styles.scss` para respetar el budget `< 12 kB`.
  - `portrait-ishamel.png`: promovida la versión retocada `PSD (1)`, normalizados `8` px `#000000` → `#252130` (`5` colores exactos, alfa binario `100%`) y aplicado recorte elíptico curvo inferior (`542` px) igualando a los otros tres retratos.
- **Verificación:** `ng build` OK (`0` warnings) y suite completa `npm.cmd test -- --watch=false` en verde.

### [FIXED-25] Fuego del suelo tapaba personajes y proyectiles y se mezclaba con sus colores
- **Síntoma:** Al caminar o disparar sobre el camino de fuego (`fireTrails`), los personajes y proyectiles quedaban dibujados debajo de las llamas y las balas/orbes enemigos (`crimson`/`cream`) se confundían con el fuego del suelo.
- **Causa raíz:** `drawFireTrailsEmissive` se ejecutaba después de `drawEnemiesCached`, `drawSummons`, `drawHero`, `drawBullets`, `drawNightHaloFast` y `drawGothicNightAtmosphere`. Además, ni las balas normales ni los orbes enemigos tenían contorno `#252130` (`void`), y el fuego de invocación compartía exactamente la misma disposición `crimson` exterior / `cream` interior que el fuego elemental.
- **Solución:**
  - `canvas-renderer.ts`: movido `drawFireTrailsEmissive` justo después de `drawFireTrails` (debajo de entidades, gemas, cofres y todos los proyectiles); agregados 2 trazos batcheados `#252130` y recuadro `#252130` en `drawBullets`, y anillo exterior sólido `#252130` (`radius + 4`) con `globalAlpha = 1` en `drawEnemyBullets`.
  - `hero-character-renderer.ts`: agregados respaldos oscuros `#252130` bajo `drawDragonBullet` y `drawFireballBullet`, reducida levemente la opacidad del fuego del suelo y aplicada inversión `R↔C` (`invertCrimsonCreamGrid`) exclusivamente a `GROUND_BURN_FRAMES`, `GROUND_BURN_EXTINCTION_SPRITES` y cinta/fallbacks de `fireTrails` (dragón y fuego elemental intactos).
- **Tests de regresión:** `renderDawnFrame_ConFuegoEnSueloPersonajesYProyectiles_DibujaFuegoDebajoYProyectilesConContornoVoid` (`canvas-renderer.spec.ts`) y `invertCrimsonCreamGrid_SoloIntercambiaRYC_ConservaVSGYPunto` (`hero-character-renderer.spec.ts`).

### [FIXED-24] Aparente corte de drops de XP al llegar a `MAX_GEMS` y pérdida de `140 XP` del Jefe con suelo lleno
- **Síntoma:** Tras acumular `95` gemas en el suelo (frecuente al moverse durante una oleada), los enemigos parecían dejar de soltar XP y los Jefes podían perder sus `140 XP` completos.
- **Causa raíz:** `mergeOverflowGem()` solo acercaba la `superGem` si superaba `900 px` (quedando oculta fuera de pantalla entre `400–890 px`), `updateGems()` nunca recogía una `superGem` abandonada si el jugador se alejaba con Dash cuando `gems < MAX_GEMS`, y el bucle de `10` gemas del Jefe (`game-engine.ts:2760`) cortaba en `MAX_GEMS` sin llamar a `mergeOverflowGem()`.
- **Solución:**
  - `combat-balance.ts`: `MAX_GEMS: 95 → 140`.
  - `game-engine.ts`: al morir un Jefe con suelo lleno, el exceso se fusiona con `mergeOverflowGem(14, ...)`; al fusionar si la `superGem` está a `> 380 px` se acerca al punto de baja (tope `300 px` desde el jugador); y en `updateGems()` cualquier `superGem` abandonada a `> 520 px` se acerca a `300 px` hacia su dirección.
- **Tests de regresión:** `step_JefeYComunConSueloLlenoASeiscientosPx_NoPierdeXpYAcercaSuperGema` (`game-engine.spec.ts`).

### [FIXED-23] Balas-dragón y llamas de quemado de Ishamel quedaban ocultas tras el velo nocturno (`0.86`)
- **Síntoma:** Al jugar con Ishamel, el jugador apenas percibía la animación del dragón de fuego al disparar.
- **Causa raíz:** `drawBullets` y `drawFireTrails` se dibujaban **debajo** de `drawNightHaloFast` (`rgba(37, 33, 48, 0.86)`). A `560–720 px/s`, cada bala-dragón salía del halo central en `~0.25s` y desaparecía en la oscuridad, mostrando además pocos frames (`11` FPS).
- **Solución:**
  - `canvas-renderer.ts`: nuevos pases `drawEmissiveDragonBullets` y `drawFireTrailsEmissive` **encima** del velo nocturno (`drawGothicNightAtmosphere`) y **debajo** de `drawEnemyBullets` (mantiene los orbes enemigos `#F2506E` siempre por encima y legibles).
  - `hero-character-renderer.ts`: aleteo subido de `11 → 16` FPS, halo ígneo discreto detrás del dragón, cinta continua de fuego solapada (`BURN_STAMP_SPACING_PX = 18 px < 38 px`, sin hogueras aisladas) que se **disipa progresivamente del inicio (`x1,y1`) hacia el final (`x2,y2`)** dejando **suelo carbonizado (`#252130`/`#2B3346`) con rescoldos `#F2506E`** enfriándose.
- **Tests de regresión:** `drawDragonBulletYEstelasYRaicesYTelegrafo_RespetanPaletaCincoColoresYCulling` y `drawFireTrailsEmissive_DisipaDesdeInicioHaciaFinalYDejaSueloCarbonizadoCaliente` (`hero-character-renderer.spec.ts`).

### [FIXED-22] Esbirros invocados por El Vigía Abisal disparaban de inmediato (`shootTimer = 0`)
- **Síntoma:** Al entrar en Fase 2, los `3` `eyebat`s invocados por `abyssal_watcher` disparaban un orbe en `0.45s` justo tras morir el Jefe.
- **Causa raíz:** `spawnMinion()` reutilizaba `createEnemyForWave()` (que si sorteaba `'shadow'` dejaba `shootTimer = 0`) y luego sobrescribía `spawned.kind = kind` sin reiniciar `shootTimer`. Además, la lluvia de gemas del Jefe caía a `34 px` (dentro del imán) bloqueando la apertura del cofre con un `level_up` inmediato.
- **Solución:** `game-engine.ts` fija `shootTimer = kind === 'eyebat' ? 2.4 : 0` al invocar esbirros, y separa el anillo de gemas del Jefe a `96 px` alrededor del cofre.
- **Tests de regresión:** `GameEngine_InvocacionesPriorizanJefeYMuerteDeJefeLimpiaBalasYSueltaRespiro` (`boss-patterns.spec.ts`) y `step_JefeDerrotado_SueltaTomoConTresOpcionesYAplicaEleccion` (`game-engine.spec.ts`).

### [FIXED-21] Burn DoT y Chispa Viva ignoraban `elementalDamageMultiplier` y Cofre de Jefe ignoraba `player.heroId`
- **Síntoma:** Builds elementales (`Mago Errante`) y de invocación (`Ishamel`) quedaban rezagadas en late-game (`Burn` fijo en `3.5 × stacks` sin escalar con *Tomo del Cataclismo* / *Eclipse Ciego* / *Cristal*; `Chispa Viva` SMG plana; y `Tomo de la Legión`/`Cataclismo` salían solo `~15%` sin cartas previas en vez de `~38%`).
- **Causa raíz:** `tickEnemyStatuses()` no recibía `stats` y omitía `stats.elementalDamageMultiplier`; `Chispa Viva` no multiplicaba por `stats.elementalDamageMultiplier`; `computeDirectTomeWeight()` en `boss-tome-system.ts` solo revisaba `player.upgrades` e ignoraba `player.heroId`.
- **Solución:**
  - `game-engine.ts`: `Burn DoT` (más `+25%` contra `rootTimer > 0`) y `Chispa Viva` ahora escalan con `stats.elementalDamageMultiplier`.
  - `boss-tome-system.ts`: `computeDirectTomeWeight()` reconoce `heroId === 'ishamel'` y `heroId === 'mage'`.
- **Tests de regresión:** `step_DashEstiloHades_EsquivaOrbeConIframesActivaPactoSombraYRespetaCooldown` y `step_BurnYChispaViva_EscalanConDanoElementalYBonusContraRaices` (`game-engine.spec.ts`).

### [FIXED-20] Enemigos inmovilizados por Raíces del Pantano se deslizaban por separación suave entre hordas
- **Síntoma:** En `step_MagoErrante_AlternaCuatroElementosSinRepetirYRaicesInmovilizanComunesYSoloRalentizanJefe`, un enemigo común afectado por `rootTimer > 0` seguía desplazándose (`140 → 139.955 px`) al cruzarse con el Jefe u otros enemigos.
- **Causa raíz:** El bloque de separación suave entre enemigos en `GameEngine.updateEnemies()` desplazaba ambos cuerpos (`a` y `b`) sin verificar si alguno estaba enraizado (`rootTimer > 0`).
- **Solución:**
  - `game-engine.ts`: la separación suave omite modificar posición de entidades con `rootTimer > 0` (los enemigos libres se apartan alrededor del objetivo anclado al suelo).
  - `game-engine.spec.ts`: `step_CaminarSinPararEnUnaSolaDireccion_ReubicaEnemigosLejanosYMantienePresion` actualizado para usar `'ishamel'` y aislar la lógica de reubicación sin que el Ciclo Elemental del Mago mate `54/110` enemigos apilados al caminar sin disparar.
- **Tests de regresión:** `step_MagoErrante_AlternaCuatroElementosSinRepetirYRaicesInmovilizanComunesYSoloRalentizanJefe` y `step_CaminarSinPararEnUnaSolaDireccion_ReubicaEnemigosLejanosYMantienePresion` (`game-engine.spec.ts`).

### [FIXED-19] Personaje detenido al recargar o hacer clic derecho mientras se mantiene movimiento (`WASD` / táctil)
- **Síntoma:** Al jugar con teclado y ratón (y también al tocar el botón `R` en móvil), había situaciones donde el personaje dejaba de moverse durante la recarga aunque el jugador siguiera manteniendo `WASD` o el joystick izquierdo.
- **Causa raíz:**
  1. `window.addEventListener('contextmenu', onContext)` ejecutaba `this.clearAllInput()` tras `e.preventDefault()`, borrando `heldDirectionKeys` (`WASD`) en cuanto el jugador tocaba clic derecho (aunque el menú contextual ya estaba bloqueado y el SO no robaba `keyup`). Como Windows solo auto-repite la última tecla presionada, al haber presionado `R` las teclas `WASD` mantenidas no volvían a disparar `keydown`, dejando al héroe inmóvil hasta soltar y volver a presionar.
  2. `onKeyDown` no interceptaba `e.preventDefault()` para `R` en combate ni protegía combinaciones con `Ctrl`/`Alt`/`Meta`, y `requestReload()` / `handleMouseDown()` no liberaban foco de botones del HUD.
  3. En móvil, `.touch-reload-btn` usaba solo `(click)` sin `(touchstart)` con `preventDefault()/stopPropagation()`, y `touchcancel` podía resetear el joystick de movimiento activo.
- **Solución:**
  - `game.presenter.ts`: `onContext` ejecuta únicamente `e.preventDefault()` sin limpiar `heldDirectionKeys`; `onKeyDown` soporta `KeyR` sin modificadores con `preventDefault()`, `requestReload()` y `handleMouseDown()` llaman `blurActiveElement()`, y `onTouchCancel` solo libera toques ausentes de `e.touches`.
  - `game.page.html` / `game.page.scss`: agregado `(touchstart)` con `preventDefault()+stopPropagation()` en `.touch-reload-btn` y `min-height: 28px` estable en `.ammo-box`.
- **Test de regresión:** `reloadYContextMenuConTecladoYRaton_MientrasSeMantieneWASD_NuncaFrenaAlPersonaje` (`game.presenter.spec.ts`).

### [FIXED-18] Barra izquierda de mejoras en móvil tapaba e inutilizaba el joystick táctil al llenarse
- **Síntoma:** Al acumular varias mejoras en móvil, los íconos `32×32` en la barra superior izquierda (`.upgrade-chips`) se apilaban en múltiples filas hacia abajo, cubriendo la zona táctil izquierda e impidiendo usar el joystick de movimiento. Además, los contenedores `.hud-left` y `.hud-right` tenían `pointer-events: auto` sobre su espacio vacío.
- **Causa raíz:** `.upgrade-chips` tenía `flex-wrap: wrap` sin límite de ranuras visibles (`max-width: 145px` → solo 3 íconos por fila, creciendo más de 220px hacia abajo con 15+ mejoras) y `.hud-left`/`.hud-right` interceptaban toques en toda su columna en lugar de delegar solo en botones concretos.
- **Solución:**
  - `game.presenter.ts`: agregados `visibleHudUpgrades` y `overflowHudUpgradesCount` (`computed()`), limitando el HUD a **1 sola fila compacta** en móvil (`2` íconos recientes + píldora `+N`, máx. `3` ranuras / `36px` de alto sin importar cuántas mejoras tenga la run) y a `7` + `+N` en escritorio; al tocarla se abre el Códice completo.
  - `game.page.scss`: `pointer-events: none` en `.hud-left` y `.hud-right` (espacios vacíos, corazones, munición y contadores 100% transparentes al tacto), manteniendo `pointer-events: auto; touch-action: none` exclusivamente en botones reales (`.hud-actions`, `.upgrade-chips--clickable`, `.touch-reload-btn`) y `flex-wrap: nowrap` en móvil.
- **Test de regresión:** `visibleHudUpgrades_EnModoTactilYEscritorioConMuchasMejoras_LimitaVisiblesYMuestraDesborde` (`game.presenter.spec.ts`).

### [FIXED-17] Pantalla móvil desplazándose, rebotando o haciendo zoom al caminar o apuntar
- **Síntoma:** En teléfonos (Android Chrome / iOS Safari), arrastrar los pulgares para caminar o apuntar movía la pantalla del navegador (scroll, rebote elástico, barra de direcciones o zoom táctil).
- **Causa raíz:** `html`/`body` no bloqueaban el scroll durante la partida, `.arena-shell` usaba `position: relative; width: 100vw; height: 100dvh;` (en lugar de `position: fixed; inset: 0`), `document` no cancelaba `touchmove`/`gesturestart` cuando un toque tocaba fuera del `<canvas>` o usaba dos dedos, y cualquier micro-`resize` de la barra del navegador reseteaba el controlador táctil.
- **Solución:**
  - `styles.scss` + `game.presenter.ts`: clase `dawn-arena-lock` en `html`/`body` (`position: fixed; inset: 0; overflow: hidden; overscroll-behavior: none; touch-action: none; -webkit-touch-callout: none`) activada en `start()` (con `scrollTo(0, 0)`) y liberada limpiamente en `stop()` para no afectar el scroll de Home.
  - `game.page.scss`: `.arena-shell` fijado con `position: fixed; inset: 0; width: 100%; height: 100%;` (conservando `right: auto; bottom: auto;` en `&--virtual-landscape`).
  - `game.presenter.ts`: listeners `{ passive: false }` en `document` para `touchmove`, `gesturestart` y `gesturechange` bloqueando desplazamiento nativo únicamente cuando `phase === 'playing'` (los modales de Pausa/Códice/Level-Up conservan su scroll normal), y `onPhysicalChange` solo resetea los sticks si cambió la orientación efectiva.
- **Test de regresión:** `startYStop_BloqueaScrollYTouchMoveEnCombateYPermiteScrollEnModales` (`game.presenter.spec.ts`).

### [FIXED-16] Tirones / caída de FPS al elegir cartas (readbacks GPU + VSync 60Hz + marcador FPS)
- **Síntoma:** Al elegir una mejora en Level-Up (especialmente ramas como *Escarcha Nocturna* o *Invocaciones*) se percibía un tirón/caída de FPS, y el marcador de FPS (`F3`) abría el buscador de Chrome (`Ctrl+F`) o tardaba/mentía frente a frames salteados en 60Hz.
- **Causa raíz (4 factores combinados):**
  1. **Readbacks síncronos de GPU en `DawnPixelSpriteStore`:** al elegir mejoras como *Escarcha* (`chill`) o aparecer nuevos frames de ataque/invocación, `bakeVariant()` llamaba `ctx.getImageData()` sobre canvases acelerados por GPU sin `{ willReadFrequently: true }`, forzando flushes GPU→CPU en pleno combate.
  2. **Salto de frames por borde VSync 60Hz (`16.3–16.65ms < 16.6667ms`):** en `GamePresenter.processAnimationFrame()`, cuando el tick de 60Hz llegaba décimas de milisegundo antes de `1/60s`, `simAccumulator < fixedStep` salteaba `renderCurrentFrame()` y en el frame siguiente corría 2 pasos de golpe; además el 1er frame tras cerrar un modal retornaba sin dibujar.
  3. **Reconstrucción síncrona del Códice al cerrar el modal:** `chooseUpgrade()` recalculaba los 4 arreglos del códice (`buildBranchTrees`, `buildSynergyGuide`, `buildOwnedUpgradesList`, `buildOwnedBossTomesList`) aunque el panel de Códice estuviera cerrado.
  4. **Marcador FPS y tecla `F3`:** `F3` no ejecutaba `e.preventDefault()` (abriendo el buscador de Chrome y robando foco); el contador sumaba ticks `rAF` aun sin renderizar y solo refrescaba cada `1000ms`.
- **Solución:**
  - `pixel-sprite-store.ts`: `prewarmAllInGameSprites()` pre-hornea una sola vez al cargar la hoja todas las variantes (`normal`, `flash`, `chill`, `emissive`) con `{ willReadFrequently: true }` → **0 `getImageData` durante combate**.
  - `game.presenter.ts`: tolerancia VSync `FIXED_STEP_VSYNC_EPSILON_SEC = 0.0012` (1.2ms), renderizado en cada frame activo (incluido el 1er frame al salir de un modal), `e.preventDefault()` para `F3`, contador real de frames pintados con ventana responsiva de `500ms`, y Códice migrado a Angular `computed()` 100% lazy basado en `buildVersion`.
  - `canvas-renderer.ts`: camino rápido sin `save/restore` en `drawAnchoredPixelSprite()` cuando no hay espejo ni inclinación.
- **Tests de regresión:** `prewarmAllInGameSprites_AlCargarTextura_PrehorneaTodasLasVariantesConWillReadFrequentlyYCeroReadbacksPosteriores` (`pixel-sprite-store.spec.ts`) y `stepFrameForTesting_ConJitterVsync60HzYCambioARendimiento30Fps_MideFpsRealesSinSaltarFrames` (`game.presenter.spec.ts`).

### [FIXED-15] Casos borde de teclas trabadas, auto-repeat y puntero al abrir o elegir cartas en modales
- **Síntoma:** Al aparecer el cartel de Level-Up / Cofre de Jefe o al elegir una carta, existían 7 situaciones borde donde teclas o disparo podían quedar trabados o cortados:
  1. **Desfase de token `key` vs `code` (`w`/`W` vs `KeyW`):** si `keydown` guardaba `'keyw'` y `keyup` llegaba sin `code` (o con `Shift`/`CapsLock`), `'keyw'` no se eliminaba de `heldDirectionKeys` dejando al héroe caminando solo.
  2. **Auto-repeat del sistema operativo (`e.repeat = true`):** mantener `R`, `1–4`, `Escape`, `P` o `F` quemaba todos los rerolls, elegía cartas consecutivas tras una Super-Gema o pausaba/despausaba en bucle.
  3. **Click derecho en el modal/HUD (`contextmenu`) y tecla `Meta`:** `contextmenu` solo se prevenía en `<canvas>` y no en la capa `.overlay`; un click derecho accidental abría el menú del navegador y robaba el `keyup` de `WASD`.
  4. **Foco retenido en botones de HUD/Modal (`REROLL`, `AUTO`, `SFX`, `PAUSA`):** podían quedar enfocados y dispararse con `Enter` tras volver al combate; además atajos por teclado corrían fuera de `NgZone` con `OnPush`.
  5. **Click izquierdo mantenido al elegir carta con teclado (`1–4`):** `clearTransientPointerInput()` ponía `mousePressed = false` sin re-sincronizar `(e.buttons & 1)` al mover el mouse, cortando el disparo hasta volver a hacer click.
  6. **Joystick táctil sin limpiar al *aparecer* el modal:** solo se reseteaba al cerrar y el canvas aceptaba toques durante `level_up`/`chest`.
  7. **Atajos `1–4` con `Shift` o `Numpad`:** `Number(key)` fallaba con `Shift+1` (`!`) o teclado numérico.
- **Solución (`game.presenter.ts`):**
  - Tokenización canónica estricta `toCanonicalDirectionToken()` (`keyw/keys/keya/keyd/arrow*`) idéntica en `keydown` y `keyup`.
  - Ignorar `e.repeat` en todas las teclas de acción; limpiar inputs en `Meta` y `contextmenu` a nivel `window`; `blurActiveElement()` + `ngZone.run` en acciones de botones/teclado.
  - Limpieza inmediata de puntero/touch en `enteringGuardedModal` (conservando `heldDirectionKeys`), bloqueo de `mousedown`/`touchstart` en canvas fuera de `playing`, y listener `window.mousemove` sincronizando `mousePressed = (e.buttons & 1) === 1`.
  - Soporte de `Digit1..9` y `Numpad1..9` en `resolveOptionHotkeyIndex()`.
- **Tests de regresión:** `handleKeyDownYKeyUp_DesfaseCodeRepeatYMeta_NuncaDejaTeclasTrabadasNiGastaRerolls` y `modalLevelUp_PunteroYTouchAlAparecerYReanudar_LimpiaAlEntrarYSincronizaMouseButtons` en `game.presenter.spec.ts`.

### [FIXED-14] Exceso de cofres cada 90s (8/8 sinergias repetidas) y balance de ramas Trade-Off / Pactos *(antes `OPEN-05`)*
- **Síntoma original:** Con `bossIntervalSeconds = 90` (`13` cofres gratis en 20 min) todas las victorias desbloqueaban el catálogo entero (`8/8` sinergias) sin decisiones reales ni variedad entre partidas. Adicionalmente, en el primer simulacro de 96 partidas con las nuevas ramas de intercambio se detectaron 2 desbalances antes de publicar:
  1. **Glass Cannon (`Pacto de Cristal`) demasiado castigado (`3%` win rate):** `Filo de Cristal` y `Sangre Fría` restaban `-1 ♥` dos veces antes del min 2, y el bono de `Corazón de Vidrio` / `Pacto de Cristal` era aditivo (insuficiente para compensar `1 ♥`).
  2. **`Sobremarcha` (`Salva Corta` / `Rebote Caótico`) sobredimensionada (`78%` win rate):** dar `+2` proyectiles a armas de 1 bala en un solo T2 triplicaba el DPS sostenido.
- **Solución:**
  - Migrada cadencia de Jefes a **4 hitos (`04:00`, `08:00`, `12:00`, `16:00`)** con **Cofre de Jefe de 3 opciones exclusivas** (`boss-tome-system.ts`: 4 Tomos Directos, 4 Tácticos y 6 ☠ Pactos Malditos con castigos de skill/intelecto) y **pool orgánico con pesos** (`upgrade-system.ts`).
  - Rediseñado `Sangre Fría` a restricción de habilidad (*vida llena*, sin doble `-1 ♥`), aplicados multiplicadores reales de Glass Cannon (`×1.45` / `×1.65`) con empuje defensivo, y ajustada `Sobremarcha` (`+1 proy. / +2 escopeta`, `-10%/-20% daño/bala`) respetando todos los pisos duros (`maxHearts ≥ 1`, `magazineSize ≥ 1`, `damage ≥ 25%`, `fireRate ≥ 0.45/s`, `lightRadius ≥ 115 px`).
- **Verificación en simulacro de 96 partidas de jugador normal (`3` arquetipos × `4` armas):** `0` errores de invariantes/Hard Caps, `4.0` cofres/victoria, `6.2–8.1 / 12` sinergias (ya nunca se regala todo), **`13` muertes reales en min `8–20`**, y los 3 estilos equilibrados (`classic 31%`, `glass_cannon 28%`, `overdrive 53%`).
- **Tests:** `boss-tome-system.spec.ts`, `balance-invariants.spec.ts` (pisos duros de castigos + grafo 10 ramas / 12 sinergias), `upgrade-system.spec.ts` (pesos orgánicos), `game-engine.spec.ts`, `game.presenter.spec.ts` y `game.integration.spec.ts`.

### [FIXED-13] Caída de FPS al seleccionar mejoras durante la partida
- **Síntoma:** Al elegir una mejora en Level-Up (especialmente al acumular mejoras, proyectiles múltiples o ramas elementales), los FPS caían de golpe y el juego perdía fluidez progresivamente.
- **Causa raíz (5 cuellos de botella encontrados en `game.presenter.ts`, `game.page.ts`, `game-engine.ts` y `canvas-renderer.ts`):**
  1. **Reconstrucción del códice y chips en cada disparo/baja:** `syncSignalsIfChanged()` corría dentro de `ngZone.run()` 20–60 veces/seg y reconstruía desde cero `buildOwnedUpgradesList()`, `buildBranchTrees()` (8 ramas × 32 nodos), `buildSynergyGuide()` (con `.sort()`) y un nuevo array `activeUpgrades` en cada cambio de `ammo`/`xp`/`kills`.
  2. **Caída artificial en el medidor de FPS tras Level-Up:** `fpsWindowStart` no se reseteaba al pausar en el modal de Level-Up, dividiendo los frames previos por 4–5 segundos al reanudar (`5–15 FPS`).
  3. **`ChangeDetectionStrategy.Default` en `GamePage` y `BuildCodexPanelComponent`:** disparaba chequeo completo del árbol de vistas en cada actualización de HUD.
  4. **Emojis de color (`⚡`, `❄`, `♥`, `★`) en `ctx.fillText()`:** al elegir Rayo o Escarcha, forzaban fallback de fuente a `Segoe UI Emoji` en cada frame dentro del canvas monoespaciado.
  5. **Sin tope de balas del jugador (`state.bullets`) y sin batching en `drawBullets()`:** combos de Astillas/Abanico/Doble Disparo podían superar 150–300 balas con un `beginPath()+stroke()` individual por bala y arreglos `setLineDash([...])` creados cada frame.
- **Solución:**
  - Memoización estricta por `buildSignature` en `game.presenter.ts` (`0` reconstrucciones del códice/chips durante combate), throttling `66ms` (`~15 Hz`) para contadores no críticos de HUD (`ammo/xp/kills/gold`) manteniendo cambios críticos instantáneos, y reseteo limpio de `fpsWindowStart`/`fpsFrames` en pausas y modales.
  - Activado `ChangeDetectionStrategy.OnPush` en `GamePage` y `BuildCodexPanelComponent`.
  - Tope `MAX_PLAYER_BULLETS = 160` en `combat-balance.ts` / `game-engine.ts` (priorizando siempre disparos primarios) y textos flotantes 100% ASCII monoespaciados sin fallback emoji.
  - Batcheo de `drawBullets()` en `canvas-renderer.ts` (máx. 3 `stroke()` + 2 pasadas de núcleos por frame) y constantes reutilizables para `setLineDash`.
- **Tests de regresión:** `chooseUpgrade_TrasPausaEnLevelUpYDisparoContinuo_NoReconstruyeCodiceNiDesplomaFps` (`game.presenter.spec.ts`), `step_ConPoolDeBalasLleno_RespetaMaxPlayerBulletsYPriorizaDisparoPrincipal` (`game-engine.spec.ts`) y `renderDawnFrame_ConTreintaBalasDeTresColores_AgrupaStrokesEnBatchesPorColor` (`canvas-renderer.spec.ts`).

### [FIXED-12] Desfase del reloj de partida (temporizador lento a <20 FPS y relojes mezclados)
- **Síntoma:** Al jugar (especialmente en móvil o tras pausas/subidas de nivel), el temporizador de `20:00 → 00:00` se sentía irregular o más lento que el tiempo real.
- **Causa raíz (3 fallos detectados en `game.presenter.ts`):**
  1. **Relojes mezclados:** `start()`, `chooseUpgrade()` y `closeChestModal()` fijaban `lastTimestamp = performance.now()`, mientras `requestAnimationFrame` entregaba su propio `now` (`DOMHighResTimeStamp` de inicio de frame, desfasado `0–16ms`), descartando frames al reanudar.
  2. **Reloj lento por debajo de 20 FPS:** `dt = Math.min(0.05, ...)` recortaba cada frame a `50ms` y descartaba el tiempo sobrante; a `15 FPS` (`66.7ms/frame`), `1` minuto real solo avanzaba `45s` en el contador.
  3. **Física dependiente del framerate:** un `dt` variable producía distinta cadencia entre monitores de `144 Hz` y `30 Hz`, además de pausas constantes cada ~18s por las 53 subidas de nivel (`OPEN-03`).
- **Solución:** Implementado **Fixed-Step Accumulator (`60 Hz`, `FIXED_SIM_STEP_SECONDS = 1/60`, `MAX_FRAME_DELTA_SECONDS = 0.25s`)** anclado estrictamente al `now` de `rAF` (tanto para simulación como para medición de FPS), congelando acumulador y timestamp durante Pausa/Level-Up/Cofres. Garantiza `1.000s` real = `1.000s` de juego entre `4` y `144 FPS` y protege contra saltos al cambiar de pestaña.
- **Tests de regresión:** `stepFrameForTesting_ADiezFpsYCientoVeinteFpsYPausa_MantieneRelojEnTiempoRealExacto` en `game.presenter.spec.ts`.

### [FIXED-11] Curva de XP desbocada (Nivel 53 en 20 min) y exceso de gemas directo al bolsillo *(antes `OPEN-03`)*
- **Síntoma:** En 200 partidas simuladas, el jugador alcanzaba Nivel `17` al min 4, Nivel `29` al min 8 y Nivel `53.1` al min 20, recibiendo ~20 corazones gratis y XP teletransportada al bolsillo al superar `95` gemas.
- **Solución:**
  - Nueva curva en dos tramos `calculateXpToNextLevel(level)` en `combat-balance.ts`: arranque ágil (`14 XP` para Nvl 2 en `~13–20s`; Nvl `~12` al min 4) con rampa cuadrática desde Nvl 9 y Nvl 15 para culminar los 20 min exactamente en **Nivel `24.0`** (verificado en simulacro de 80 partidas con perfiles de jugador normal: `Min 1 = 3.7`, `Min 4 = 12.2`, `Min 8 = 17.0`, `Min 10 = 18.9`, `Min 15 = 22.0`, `Min 20 = 24.0`).
  - Reemplazado el crédito gratuito de XP en `MAX_GEMS (95)` por **`mergeOverflowGem()` (Super-Gema concentrada estilo *Vampire Survivors*)**: fusiona el exceso en un cristal doble carmesí/crema (`#F2506E` + `#F3D7BF`) sobre el suelo, cacheado en `DawnRenderCache` y reubicado si queda a `> 900 px` atrás.
- **Tests de regresión:** `step_ExcesoDeGemasEnMaxGems_FusionaEnSuperGemaEnSueloSinRegalarXpAlBolsillo` (`game-engine.spec.ts`), `calculateXpToNextLevel_CurvaDosTramos_ArrancaAgilYAcotaNivelFinalEn20Min` (`balance-invariants.spec.ts`) y `renderDawnFrame_ConSuperGema_DibujaContornoCrimsonYNucleoCream` (`canvas-renderer.spec.ts`).

### [FIXED-10] Teclas de movimiento (`WASD` / Flechas) atascadas tras elegir una mejora *(antes `OPEN-02`)*
- **Síntoma:** Al presionar o mantener teclas de movimiento mientras se elegía una mejora en Level-Up, el héroe quedaba detenido hasta soltar y volver a apretar la tecla.
- **Causa raíz:** `handleKeyDown()` en `game.presenter.ts` hacía `return;` dentro de `if (phase === 'level_up')` antes de registrar teclas de dirección, y los `<button>` del modal podían retener el foco del teclado al cerrarse.
- **Solución:** Implementado `heldDirectionKeys: Set<string>` normalizado por `event.code` (`KeyW/A/S/D`, `Arrow*`) actualizado **siempre** en `keydown`/`keyup` (con `{ capture: true }` y limpieza en `blur`/`visibilitychange`), sincronizado cada frame en `syncInputForFrame()` más `blurActiveElement()` al cerrar modales.
- **Test de regresión:** `chooseUpgrade_TeclaPresionadaAntesODuranteLevelUp_MueveAlInstanteSinAtascarse` en `game.presenter.spec.ts`.

### [FIXED-09] Selección accidental de mejoras al subir de nivel (Misclick) *(antes `OPEN-01`)*
- **Síntoma:** Al disparar en PC o tocar en móvil, aparecer el modal de Level-Up o Cofre en `0ms` provocaba elegir una carta por accidente.
- **Solución (Opción A):** Implementado periodo de gracia anti-misclick `MODAL_INPUT_GUARD_MS = 400ms` en `GamePresenter` (`modalInputLocked` + verificación en `chooseUpgrade`, `rerollUpgrades`, `closeChestModal` y atajos `1/2/3/R/Enter`) con indicador visual `.modal--guard` en `game.page.html/.scss`.
- **Test de regresión:** `handleKeyDown_EnLevelUpYChest_BloqueaMisclickDurante400msYPermiteElegirDespues` en `game.presenter.spec.ts`.

### [FIXED-01] Escudo Sagrado bloqueado tras el primer uso con *Fortaleza Espectral*
- **Síntoma:** El Escudo Sagrado (50s de cooldown) absorbía un golpe una sola vez y nunca volvía a reactivarse.
- **Causa raíz:** En `game-engine.ts`, cada 25 bajas `Fortaleza Espectral` ejecutaba `Math.max(22, holyShieldCooldown - 3)`. Cuando el temporizador ya estaba por debajo de `22s` (ej. `5s`), matar 25 bichos lo devolvía hacia arriba a `22s` indefinidamente.
- **Solución:** Se introdujo `shieldReductionUsed` (tope `28s` por ciclo → recarga mínima total `22s`) garantizando que el cooldown restante solo disminuya hasta `0`, más indicador visual `◈ Xs` en el HUD.
- **Commit / Test:** `f83a291` · Test de regresión `step_EscudoSagradoConFortalezaEspectral_RecargaCompletamenteVariasVecesSinTrabarseEn22s`.

### [FIXED-02] Monstruos dejaban de aparecer al caminar sin parar en una sola dirección
- **Síntoma:** Caminando continuamente en línea recta, los monstruos desaparecían por completo y el mapa quedaba vacío.
- **Causa raíz:** El héroe (`205 px/s`) superaba en velocidad a los enemigos (`52–130 px/s`); los `110` enemigos (`MAX_ENEMIES`) quedaban varados miles de píxeles detrás fuera de pantalla bloqueando `updateSpawning()`.
- **Solución:** Agregado `ENEMY_RELOCATE_DISTANCE = 780 px` y `relocateFarEnemy()` en `game-engine.ts` para reubicar enemigos (y jefes conservando HP) en el anillo delantero (`460–660 px`) limpiando telegrafiados.
- **Commit / Test:** `f83a291` · Test de regresión `step_CaminarSinPararEnUnaSolaDireccion_ReubicaEnemigosLejanosYMantienePresion`.

### [FIXED-03] Crash por mutación concurrente de `enemyBullets` al recibir impacto de bala
- **Síntoma:** `TypeError: Cannot read properties of undefined (reading 'x')` detectado en el primer segundo del simulacro de 48 partidas.
- **Causa raíz:** `updateEnemyBullets()` llamaba a `damagePlayer() → clearNearbyThreatsOnHit()` acortando `state.enemyBullets.length` mientras el mismo bucle aún compactaba el array, dejando huecos `undefined`.
- **Solución:** Compactar `enemyBullets` por completo y diferir `damagePlayer(sounds)` al salir del bucle.
- **Commit / Test:** `013899a` · Test de regresión `step_ImpactoDeBalaEnemigaConOtrasBalasEnPantalla_LimpiaSinDejarUndefined`.

### [FIXED-04] Parpadeo y movimiento mareante del halo de luz al disparar
- **Síntoma:** Al disparar (especialmente con SMG o Revólver), el círculo de luz nocturna pulsaba y temblaba causando mareo y distracción.
- **Causa raíz:** `drawNightHaloFast()` agrandaba el radio `+8%` en cada `muzzleFlashTimer > 0` y usaba coordenadas afectadas por el `screen shake` del disparo.
- **Solución:** Eliminado el pulso de `+8%`, desacoplado el halo del `shake` de cámara y suavizado `shakeAmount` de disparos normales en `catalog.ts`.
- **Commit / Test:** `44ed063` · Test de regresión `renderDawnFrame_AlDispararConMuzzleFlashYShake_MantieneHaloDeLuzTotalmenteEstable`.

### [FIXED-05] Riesgo de "Sopa de Balas" enemigas inesquivables y disparos a quemarropa
- **Síntoma:** Tras el minuto 2, `47%` de los spawns eran tiradores sin tope de balas, disparando a `190 px/s` sin aviso incluso a `40 px` del jugador, y al recibir golpe las balas cercanas no se despejaban.
- **Solución:** Reglas anti-"Sopa de Balas" implementadas en `combat-balance.ts`, `wave-spawner.ts` y `game-engine.ts`: máx. `25%` tiradores (`≤ 12` vivos), `MAX_COMMON_ENEMY_BULLETS = 16`, director de fuego `0.22s`, distancia mínima `115 px`, velocidad `142–155 px/s`, telegrafiado `#F2506E` (`0.45s–0.60s`), hitbox justa (`9.5 px`), limpieza de balas en `140 px` al golpear y `-70%` disparo común durante Jefes.
- **Commit / Test:** `6f57ec3` · Suite `balance-invariants.spec.ts` + verificado en 48 partidas simuladas (`PeakBalas = 16`).

### [FIXED-06] `Rayo en Cadena` penalizaba injustamente a la Escopeta y armas lentas
- **Síntoma:** El rayo escalaba sobre `stats.damage` (daño de 1 solo perdigón = `14` en Escopeta vs `5` perdigones = `70` reales), dejando a la Escopeta a `~6.5 DPS` de rayo frente a `~32 DPS` del SMG.
- **Solución:** Fórmula antipenalización en `combat-balance.ts`: `calculateElementalDamage()` usa daño base propio de la rama + `%` acotado de `totalShotDamage` (`damage × projectilesPerShot`).
- **Commit / Test:** `6f57ec3` · Test `calculateElementalDamage_EscopetaYBallestaVsSmg_NoPenalizaArmasMultiPerdigon`.

### [FIXED-07] Ralentización severa de FPS tras elegir varias habilidades
- **Síntoma:** El juego perdía fluidez progresivamente al acumular mejoras y enemigos en pantalla.
- **Causa raíz:** `(mousemove)` en template Angular disparaba Change Detection por píxel; `createRadialGradient` full-screen a `dpr=2`, 400 celdas de suelo y cientos de paths vectoriales por frame; Web Audio sin throttling ni `disconnect()`; renderizado activo incluso en pausa/modales.
- **Solución:** `DawnRenderCache` (patrón de suelo, textura halo `256×256`, sprites cacheados de enemigos y gemas), resolución nativa `1×`, listeners nativos fuera de Angular en `GamePresenter`, throttling de Web Audio + `disconnect()`, frame congelado en modales y topes de partículas/textos.
- **Commit:** `aa51318`.

### [FIXED-08] Errores de configuración de entorno, build y deploy
- **Angular 22 Vitest coverage:** `--code-coverage` no existe en Angular 22 (`@angular/build:unit-test` usa Vitest); corregido a `--coverage` + `@vitest/coverage-v8@^5.0.0`.
- **Budget `anyComponentStyle` en `game.page.scss`:** ajustado a `12kB warning / 16kB error` en `angular.json` y modularizado el códice en `BuildCodexPanelComponent`.
- **Netlify deploy manual de 1 solo `index.html`:** fallaba por falta de bundles JS/CSS; resuelto conectando el repositorio `AlCBE/ascii-survivor` con `netlify.toml` (`NODE_VERSION = "24"`).
- **Aislamiento de cuenta Git personal vs laboral:** verificado usuario exacto `AlCBE` (`l` minúscula, ID `370260997`) y configurado estrictamente con `git config --local` sin tocar la configuración global del trabajo.
