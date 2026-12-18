# BUGS_AND_ISSUES_LOG.md — Registro de Errores (Solucionados y Pendientes)

> **Propósito:** Mantener un historial técnico transparente de todos los bugs de jugabilidad, balance, rendimiento, UX y entorno encontrados en **ASCII SURVIVOR**, indicando cuáles ya fueron resueltos (con su causa raíz y commit) y cuáles siguen abiertos con sus soluciones propuestas.

---

## 1. Errores y Problemas Pendientes (NO Solucionados todavía)

### [OPEN-03] Curva de XP demasiado acelerada y exceso de gemas (`MAX_GEMS`) directo al bolsillo
- **Prioridad:** Alta (Balance — confirmado en simulacro masivo de **200 partidas** de 20 min)
- **Síntoma:** En 200 partidas simuladas, al min `04:00` el promedio ya es **Nivel 17**, al min `08:00` **Nivel 29**, y al min `20:00` **Nivel 53.1** (`146/146` partidas que pasan el min 8 sobreviven hasta el min 20 con **0 muertes en los últimos 12 minutos**). Incluso el bot `random` gana `70–90%` porque obtiene las 32 mejoras, las 8/8 sinergias y ~20 corazones gratis vía `Sangre Nocturna`.
- **Causa raíz:** Fórmula `xpToNext = 14 + level*12 + level²*1.5` demasiado baja para ~8.800 bajas en 20 min, y en `handleEnemyKilled()` cuando `gems.length >= 95` el XP sobrante se suma directo a `p.xp` sin tener que recogerlo.
- **Solución propuesta:**
  - Recalibrar `xpToNext` para finalizar una run de 20 min en **Nivel `22–26`** (primer Level-Up en `~18s`, Nivel 15 cerca del min 10, `2–4` sinergias por partida).
  - Al llegar a `MAX_GEMS (95)`, **fusionar el valor** en una **Super-Gema concentrada** en el suelo (estilo *Vampire Survivors*) en lugar de acreditarlo gratis al bolsillo.

### [OPEN-05] Curva de dificultad invertida (89% de muertes antes del min 4 y 0% tras min 8) + leve ventaja de `SMG`
- **Prioridad:** Alta (Balance — detectado en simulacro masivo de **200 partidas**)
- **Síntoma:** De `54` derrotas totales en 200 partidas, `48` (`89%`) ocurren entre el min `01:00` y `04:00`, mientras entre el min `08:00` y `20:00` no murió ninguna partida (`0` derrotas). Además, `SMG` logra `80%` de victorias totales (`90%` incluso en build random y `40%` corriendo en línea recta) frente a `68%` de `REV` y `XBW` (`76%` `SHG`).
- **Causa raíz:**
  1. El primer Jefe aparece demasiado pronto (`bossIntervalSeconds = 90s` → min `01:30`, cuando el jugador apenas es Nivel `3`) y los Brutos/Cultistas ya entran en el min `01:50` (`110s`), antes de que armas más pausadas (`REV`/`XBW`) tengan mejoras.
  2. La curva de XP (`OPEN-03`) vuelve inmortal al jugador después del min `08:00`.
  3. `SMG` combina alta cadencia (`9.5/s`) con `Chispa Viva` desde el segundo 0, dándole una pequeña ventaja temprana en limpieza de enjambres.
- **Solución propuesta:**
  - Mover el 1er Jefe al hito diseñado de Acto I (**min `04:00`**, como define `GAME_BALANCE_GUIDE.md §6`) y escalonar Cultistas/Brutos a Acto II (`04:00+`).
  - Combinarlo con la recalibración de XP (`OPEN-03`) y ajustar levemente la presión de Acto III–IV para que la tensión crezca progresivamente del min 4 al 20 (en vez de concentrarse en los primeros 3 minutos).
  - Revisar `Chispa Viva` de `SMG` (`CD 0.22s → 0.28s` o `10% → 8%`) y re-simular 200 partidas para verificar que las 4 armas queden dentro de una banda pareja (`±5–8%`).

### [OPEN-04] Badge flotante "Powered by Netlify" en el hosting público gratuito
- **Prioridad:** Baja (Estética de Deploy)
- **Síntoma:** El plan Free de Netlify inyecta un botón flotante "Powered by Netlify" sobre la web publicada.
- **Solución propuesta (opcional):** Migrar o duplicar el deploy estático del frontend a **GitHub Pages** (`.github/workflows/deploy-pages.yml`) o **Cloudflare Pages**, ambos gratuitos y sin marca de agua flotante.

---

## 2. Errores Solucionados (Historial Completo con Verificación)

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
