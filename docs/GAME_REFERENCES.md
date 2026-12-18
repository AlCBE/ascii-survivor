# GAME_REFERENCES.md — Biblia de Referencias de Diseño (Vampire Survivors · 20 Minutes Till Dawn · Disfigure)

> **Propósito:** Reunir en un solo lugar las mecánicas, lecciones de diseño y aprendizajes de comunidad de nuestros **3 juegos de referencia** — distinguiendo qué ya aplicamos en **ASCII SURVIVOR**, qué descartamos a propósito y qué ideas nuevas (especialmente de **Disfigure**) guardamos para futuros sprints.

---

## 1. Vampire Survivors *(Referencia de Loop, Oleadas y Meta-Progresión)*

*(Ver también la nota histórica [VampireSurvivors_Reglas_y_Mecanicas.txt](VampireSurvivors_Reglas_y_Mecanicas.txt)).*

### Qué tomamos y aplicamos en ASCII SURVIVOR
- **Loop roguelite de supervivencia continua:** mapa infinito en mosaicos sin cortes, oleadas crecientes, recolección de gemas de XP, elecciones de Level-Up y meta-progresión persistente entre partidas.
- **Reubicación de enemigos lejanos (*Wrap / Relocation*):** cuando el jugador camina en una sola dirección, los enemigos que quedan demasiado atrás fuera de cámara se reubican en el anillo delantero (`relocateFarEnemy()` a `780 px`) para que el mapa nunca quede vacío ni se bloquee `MAX_ENEMIES`.
- **Super-Gema concentrada al llegar a `MAX_GEMS` (`95`):** al alcanzar el tope de cristales en pantalla, el XP excedente se fusiona en una **Super-Gema carmesí/crema (`#F2506E` + `#F3D7BF`)** en el suelo en lugar de regalarse directo al bolsillo, manteniendo 60–120 FPS y recompensando ir a recogerla (y si queda a `> 900 px` atrás, se acerca a la zona de caída).
- **Curva de XP en tramos (rápido al principio, rampa en mid/late):** arranque instantáneo (`Nivel 2` en `~15s` con `14 XP`), progresión ágil hasta Nivel 10 para armar la build base, y rampa progresiva a partir del Nivel 9 y 15 para terminar los 20 min en Nivel `~23–25`.
- **Meta-progresión justa con reembolso 100% gratis:** el oro/almas persistentes compran mejoras permanentes que se pueden reembolsar al 100% sin penalización (planificado para Sprint 3 Backend).
- **Cofres / Tomos de Jefes celebratorios:** derrotar jefes suelta un cofre con recompensa de alto impacto y evolución/sinergia.
- **Concepto de "Romper la Run" (*God Run*):** permitir que conectar un combo completo de mejoras y sinergias se sienta explosivo en los últimos minutos sin sacrificar FPS.

### Qué tenemos pendiente adoptar de Vampire Survivors
- **Imán de Almas (drop raro de élite/jefe):** aspira todas las gemas del mapa hacia el héroe de golpe.
- **Wave Timeline + Minimum Enemies + Estampidas en línea:** recetas de oleada minuto a minuto con piso mínimo de enemigos activos para que una build fuerte nunca camine en el vacío.

### Qué descartamos a propósito
- **Disparo 100% automático sin apuntado manual:** elegimos el enfoque activo **Twin-Stick 360°** con recarga (con *auto-fire* y *auto-aim* opcionales para comodidad en móvil).

---

## 2. 20 Minutes Till Dawn *(Base Principal de Estética, Combate y Árboles)*

### Qué tomamos y aplicamos en ASCII SURVIVOR
- **Identidad visual 2D nocturna de paleta reducida:** estrictamente **5 colores** (`#252130`, `#2B3346`, `#57705D`, `#F3D7BF`, `#F2506E`), siluetas contrastadas, ojos brillantes carmesí y halo de luz alrededor del héroe.
- **Estructura de partida y Reloj Exacto (`Fixed-Step 60 Hz`):** cuenta regresiva **`20:00 → 00:00`** (pausada limpiamente durante Level-Up, Cofres y Pausa, igual que *20MTD*, *VS* y *Disfigure*, y calibrada con acumulador de paso fijo `1/60s` para que `1s` real sea siempre `1s` de juego tanto en 10 FPS como en 144 FPS) y vida en **Corazones discretos (`♥`)** con breve invulnerabilidad + onda defensiva al recibir daño.
- **Combate Twin-Stick con munición y recarga (`R`):** apuntado 360°, cargador limitado, recarga manual/automática y leve reducción de velocidad al disparar (`firingMoveFactor = 0.68`, eliminable con `Carrera sin Freno`).
- **Árboles de mejoras `T1 → T2a/T2b → T3` y Sinergias:** 8 ramas especializadas (Balística, Multiplicación, Recarga, Rayo, Fuego, Escarcha, Invocaciones y Supervivencia) conectadas en un grafo simétrico de 8 Sinergias (`Mini-Cargador`, `Tormenta de Recarga`, `Sobrecarga`, `Fuego Helado`, `Paso Glacial`, `Fortaleza Espectral`, `Prisma Perforante`, `Lluvia de Astillas`).
- **Inspiración de personajes volcada a las Armas (sin selector de personajes aparte):** en lugar de 12 personajes × 11 armas, cada arma integra desde el segundo 0 la pasiva icónica de un arquetipo (*Revólver → Shana / Rerolls*, *Escopeta → Scarlett / Onda Incendiaria*, *Ballesta → Luna / Vórtice Lunar*, *SMG → Spark / Chispa Viva*; y próximas: *Grimorio Murciélago → Lilith + Batgun*, *Lanzagranadas → Abby*, *Arco Escarcha → Yuki*, *Guadaña → Hina/Dasher*).
- **Estilo "Postura Firme con Brecha Segura":** inspiración de *Stand Your Ground* / *Siege* — permitir sostener posición cuando tu build empuja/limpia bien, dejando espacio para esquivar proyectiles telegrafiados.

### Qué tenemos pendiente adoptar de 20 Minutes Till Dawn
- **Evoluciones de Arma (Nivel 15 en lugar de 20):** elegir 1 de 2 transformaciones radicales del arma a mitad de partida.
- **Arena circular temporal en Jefes:** encerrar temporalmente el duelo contra el Jefe dentro de un anillo amplio para que el combate sea memorable y no se pueda huir indefinidamente.

### Lecciones de la comunidad (Reddit / Steam) que corregimos a propósito
- **Evitar los primeros 5–7 minutos lentos:** pasiva del arma activa desde el segundo 0 y arranque ágil.
- **Evitar dilución de RNG:** pool inteligente en Level-Up + `2` Rerolls base (`4` con Revólver).
- **Cero daño propio (*self-damage*):** las explosiones del jugador nunca lo lastiman.
- **Cero mejoras "trampa" o ambiguas:** descripciones exactas, códice in-game (`MI BUILD Y RAMAS`), y daño elemental con base propia + daño total por disparo (sin penalizar Escopeta/Ballesta).
- **Proyectiles enemigos siempre esquivables:** tope de tiradores (`≤ 25%` y `≤ 12`), máx. `16` balas comunes, director de fuego y telegrafiado obligatorio.

---

## 3. Disfigure *(Nueva Referencia Estratégica — Terror, Visión y Modos)*

**Disfigure** (Cold Brew Entertainment, Steam — *Very Positive*) es un *bullet-heaven* roguelike top-down de terror lovecraftiano que destaca por convertir **la oscuridad y la luz** en una mecánica central de jugabilidad y build, no solo en un filtro estético.

### Mecánicas clave que distinguen a Disfigure
1. **Dos Modos de Visión elegibles antes de jugar:**
   - **Modo Círculo (*Radial*):** halo de luz 360° alrededor del héroe (ideal para farmear seguro, lectura periférica y builds de postura firme — similar a nuestro halo actual).
   - **Modo Cono (*Linterna direccional*):** haz de luz que apunta hacia donde mirás; ofrece **mucho mayor alcance frontal** pero deja tu espalda en oscuridad total, elevando la tensión espacial al máximo.
2. **Mejoras y Builds centradas en la Luz y Revelación:**
   - Ramas de *Spotlight* / *Ondas de Luz* / *Radar* que potencian el daño contra enemigos dentro del haz de luz o expanden pulsos de visibilidad.
   - **Estados alterados como herramienta de visión:** quemaduras (*Burn*), descargas (*Shock*) o marcas revelan la silueta/posición de los enemigos incluso cuando se mueven fuera de tu cono/halo de luz.
3. **Progresión de Armas por Hitos de Nivel (Nvl 10 / 20 / 30):**
   - Cada arma desbloquea decisiones estructurales en niveles clave que transforman su mecánica (armas de fuego, armas de energía/láser como *Railgun* y armas cuerpo a cuerpo ultra ágiles como *Knife* o *Battle Axe*).
   - Combos comunitarios célebres: *Flashbang → Freezebang*, *Bleed → Outflow*, y *Singularity* (builds de control de área pensadas para sostener posición).
4. **Modo Rápido (*Quick Mode*):**
   - Variante que reduce a la mitad la duración de la partida acelerando los temporizadores de oleadas y jefes, manteniendo todo el arco de progreso en sesiones cortas.
5. **Enemigos y Jefes con identidad por Mapa:**
   - Enemigos nerviosos/impredecibles que aprovechan la oscuridad para emboscar, y jefes colosales propios de cada escenario.

### Ideas de Disfigure recomendadas para futuros sprints de ASCII SURVIVOR
| Idea tomada de Disfigure | Cómo encajaría en ASCII SURVIVOR (Paleta de 5 colores) | Valor que aporta |
| :--- | :--- | :--- |
| **Selector Modo Farol (Círculo) vs Modo Linterna (Cono)** | El cono usa nuestra misma textura `#252130` + haz cálido `#F3D7BF` girando con `aimAngle`, dando +bonus de almas o rango frontal | Rejugabilidad enorme y tensión real sin inflar HP enemigo |
| **Estados alterados visibles en la oscuridad** | Enemigos quemándose (`#F2506E`), congelados o marcados por rayo (`#F3D7BF`) brillan sutilmente sobre el velo nocturno | Conecta las ramas elementales con la mecánica de luz |
| **Modo Rápido ("10 Minutos")** | Mismo arco de 4 Actos, Jefes y Evolución comprimido a `10:00` con oleadas `×2` | **Ideal para jugar en teléfono** en sesiones cortas |
| **Armas cuerpo a cuerpo rápidas y Láser/Railgun** | Inspiración directa para nuestra futura `Guadaña Ciclón` (melee ágil) o futuras armas de expansión | Más variedad de estilos de juego |
| **Hitos de Arma escalonados** | Complementa nuestra Evolución Nvl 15 (pudiendo sumar un 2do hito o sinergia con Bichos Especiales) | Sensación constante de crecimiento durante toda la partida |
