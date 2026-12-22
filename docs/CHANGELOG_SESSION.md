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
- **Pendiente opcional (arte):** regenerar retrato busto plano de Ishamel + sprite `3` frames y tiles `32×32` nuevos en `dawn-icons-32.png` cuando vuelva la cuota de Nano Banana (~19:55), y diseños propios para los 4 Jefes.
