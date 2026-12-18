# BUGS_AND_ISSUES_LOG.md — Registro de Errores (Solucionados y Pendientes)

> **Propósito:** Mantener un historial técnico transparente de todos los bugs de jugabilidad, balance, rendimiento, UX y entorno encontrados en **ASCII SURVIVOR**, indicando cuáles ya fueron resueltos (con su causa raíz y commit) y cuáles siguen abiertos con sus soluciones propuestas.

---

## 1. Errores y Problemas Pendientes (NO Solucionados todavía)

### [OPEN-01] Selección accidental de mejoras al subir de nivel (Misclick en PC y Móvil)
- **Prioridad:** Alta (UX / Jugabilidad)
- **Síntoma:** Cuando el jugador está disparando (click mantenido en PC o tap continuo en móvil) y sube de nivel justo en ese instante, aparece el modal de Level-Up debajo del cursor/dedo y el siguiente click/tap elige una mejora sin querer.
- **Causa raíz:** Las tarjetas del modal de Level-Up (`game.page.html`) aceptan clicks y teclas `1/2/3` en el mismo milisegundo (`0ms`) en que cambia `phase === 'level_up'`, sin periodo de gracia ni verificación de que el jugador haya soltado el disparo previo.
- **Soluciones propuestas:**
  1. **Periodo de gracia anti-misclick (`400ms`) + exigir soltar el disparo previo** *(estándar de Hades / 20MTD / Vampire Survivors)*: bloquea clicks/taps y teclas `1/2/3` durante `0.40s` al abrir Level-Up/Cofre con una micro-animación visual de habilitación.
  2. **Confirmación en 2 pasos:** 1er click/tap **preselecciona** la carta (resaltándola y mostrando sinergias) y un 2do click/tap sobre la misma carta (o botón `CONFIRMAR`) la aplica.
  3. **Híbrido (Recomendado):** `350ms` de gracia automática siempre + opción configurable (o activo en móvil) de confirmación en 2 pasos.

### [OPEN-02] Teclas de movimiento (`WASD` / Flechas) atascadas o ignoradas al elegir una mejora
- **Prioridad:** Alta (UX / Control PC)
- **Síntoma:** Al mantener presionadas teclas de movimiento mientras se elige una mejora en Level-Up (o al cambiar de dirección justo antes de elegir), el héroe queda quieto o "atascado" hasta soltar y volver a presionar la tecla.
- **Causa raíz confirmada en código (`frontend/src/app/features/game/presenter/game.presenter.ts`, líneas 395–414):**
  1. En `handleKeyDown()`, el bloque `if (this.phase() === 'level_up') { ... return; }` retorna **antes** de ejecutar `this.setDirectionKey(k, true)`. Cualquier tecla de movimiento presionada o repetida durante `level_up` (o `chest`) es ignorada, mientras que `handleKeyUp()` sí apaga teclas soltadas.
  2. Al hacer click en un `<button>` del modal, el navegador mueve el foco del DOM al botón y, al desaparecer el modal, pueden perderse o desincronizarse eventos de teclado.
- **Solución propuesta:**
  - Reemplazar los flags mutables sueltos por un **`Set<string>` persistente de teclas físicas (`heldKeys` usando `event.code`: `KeyW`, `KeyA`, `KeyS`, `KeyD`, `ArrowUp`, etc.)** actualizado **siempre** en `keydown` y `keyup` **antes** de cualquier `if (phase === ...)` (y limpiado solo en `window.blur` / `visibilitychange`).
  - En cada frame (`syncInputForFrame()`), derivar `input.up/down/left/right` directamente desde `heldKeys`.
  - Ejecutar `(document.activeElement as HTMLElement)?.blur()` al cerrar modales de Level-Up/Cofre para evitar captura de foco en botones.

### [OPEN-03] Curva de XP demasiado acelerada y exceso de gemas (`MAX_GEMS`) directo al bolsillo
- **Prioridad:** Media-Alta (Balance — detectado por simulacro de 48 partidas de 20 min)
- **Síntoma:** En simulaciones de 20 minutos, incluso un bot eligiendo mejoras al azar alcanza **Nivel 54**, desbloquea **las 32 mejoras y las 8/8 sinergias** antes del minuto 9, y recibe `+20` corazones extra vía `Sangre Nocturna`, eliminando el peso de decidir una build.
- **Causa raíz:** Fórmula `xpToNext = 14 + level*12 + level²*1.5` demasiado baja para ~9.000 bajas en 20 min, y en `handleEnemyKilled()` cuando `gems.length >= 95` el XP sobrante se suma directo a `p.xp` sin tener que recogerlo.
- **Solución propuesta:**
  - Recalibrar `xpToNext` para finalizar una run de 20 min en **Nivel `22–26`** (primer Level-Up en `~18s`, Nivel 15 cerca del min 10, `2–4` sinergias por partida).
  - Al llegar a `MAX_GEMS (95)`, **fusionar el valor** en una **Super-Gema concentrada** en el suelo (estilo *Vampire Survivors*) en lugar de acreditarlo gratis al bolsillo.

### [OPEN-04] Badge flotante "Powered by Netlify" en el hosting público gratuito
- **Prioridad:** Baja (Estética de Deploy)
- **Síntoma:** El plan Free de Netlify inyecta un botón flotante "Powered by Netlify" sobre la web publicada.
- **Solución propuesta (opcional):** Migrar o duplicar el deploy estático del frontend a **GitHub Pages** (`.github/workflows/deploy-pages.yml`) o **Cloudflare Pages**, ambos gratuitos y sin marca de agua flotante.

---

## 2. Errores Solucionados (Historial Completo con Verificación)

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
