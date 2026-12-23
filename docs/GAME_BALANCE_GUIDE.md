# GAME_BALANCE_GUIDE.md — Reglas de Balanceo y Diseño de Dificultad Justa

> **Propósito:** Definir reglas matemáticas, presupuestos de poder (*Power Budgets*) y principios de diseño de dificultad para **ASCII SURVIVOR — Till Dawn Edition**.
>
> Todo contenido nuevo (arma, mejora, sinergia, evolución, enemigo, oleada o jefe) **debe cumplir estas reglas** antes de pasar a producción.

---

## 1. Filosofía Central (Los 5 Pilares de Experiencia)

Toda decisión de balance se evalúa contra estos 5 criterios — si un cambio rompe uno, se rediseña:

1. **Divertido desde el segundo 0:** nada de "5 minutos aburridos hasta que arranca la partida". Cada arma tiene su pasiva única activa desde el inicio y el primer Level-Up ocurre en `~15–20s`.
2. **Desafiante (pensar build y posicionamiento):** el jugador no debe poder ganar eligiendo al azar ni quedándose quieto; cada elección debe tener peso real.
3. **No tedioso:** prohibido convertir enemigos normales en "esponjas de HP" que tardan 5 segundos en morir o agregar mecánicas que tarden minutos sin hacer nada.
4. **No injusto:** todo peligro fuerte se telegrafía antes de golpear; ningún RNG malo debe destruir una partida sin margen de respuesta del jugador.
5. **Satisfactorio (con "Permiso para Romper la Run"):** alternar picos de tensión (cercos, élites, jefes) con recompensas explosivas (sinergias, Tomos, evolución de arma y breves valles de respiro). **Piso exigente, techo alto:** ninguna carta aislada debe ganar sola al minuto 3, pero conectar un combo completo (**Arma + Rama + Sinergia + Evolución Nvl 15 + ★ Sinergia Ascendida**) SÍ debe permitir **romper la run (*God Run*)** en los últimos minutos manteniendo 60–120 FPS.
6. **Estilo "Postura Firme con Brecha Segura" viable:** quedarse quieto por momentos defendiendo una posición debe ser posible y satisfactorio cuando tu build tiene buena limpieza, control o empuje (*knockback*). Los enemigos pueden acercarse hasta el borde generando tensión real, mientras tu build los disipa a tiempo creando una **pequeña brecha respirable** que te deja espacio limpio para moverte y esquivar cuando llega un ataque telegrafiado (proyectil, zona de maldición o embestida de jefe).

---

## 2. Arquitectura de Dificultad Justa (Cómo subir el reto sin frustrar)

### 2.1 Escalar por Comportamiento y Presión Espacial, NO solo por HP
Multiplicar la vida de enemigos sin cambiar su comportamiento vuelve el juego aburrido. La dificultad debe crecer combinando 4 palancas en orden de prioridad:

1. **Patrones y Formaciones:** introducir enemigos que obliguen a tomar decisiones espaciales:
   - *Enjambres rápidos* → exigen limpieza de área / retroceso para sostener tu brecha segura.
   - *Tiradores con ráfaga telegrafiada* → obligan a usar el espacio que limpiaste para esquivar lateralmente.
   - *Brutos / Tanques* → bloquean pasillos y protegen tiradores detrás.
   - *Anillos envolventes* → obligan a decidir por qué flanco abrir brecha en lugar de caminar en círculos infinitos.
   - *Élites con aura* (ej. aceleran monstruos cercanos) → obligan a priorizar un objetivo específico dentro de la horda.
2. **El Triángulo de Build (Decisiones con Costo de Oportunidad):**
   Toda partida exige responder a **3 necesidades en tensión**:
   - **Limpieza de horda (AoE / Perforación / Explosión)**
   - **Daño concentrado (Jefes / Élites)**
   - **Control y Movilidad (Escarcha, Empuje, Velocidad, Escudo)**
   > Si el jugador invierte 100% en un solo vértice e ignora los otros dos, un momento específico de la noche se lo va a cobrar (cercos, jefes o lluvia de proyectiles).
3. **Tensión Táctica en Tiempo Real:**
   - **Disparar vs. Moverse:** disparar reduce la velocidad (`firingMoveFactor = 0.68 – 0.74`), obligando a decidir cuándo soltar el gatillo para esquivar o recoger XP (salvo que invierta en una mejora Tier 3 de movilidad).
   - **Recarga Táctica:** el momento de recargar genera ventanas de vulnerabilidad (o oportunidades si el jugador armó una build de efectos de recarga).
   - **Riesgo vs. Recompensa:** enfrentarse al Jefe/Élite en vez de huir otorga Tomos de Poder y almas; ignorarlo acumula presión peligrosa en la arena.
4. **Escalado Polinómico Suave de HP (para acompañar el crecimiento multiplicativo del jugador):**
   - Evitar escalado puramente lineal (se vuelve demasiado fácil al min 10) y evitar exponencial agresivo (crea un "muro injusto" al min 10).
   - **Fórmula objetivo por minuto `m` (actualizada en `v0.13.4`):**
     `HP(m) = baseHp × (1 + 0.25 × m + 0.032 × m²)`
     - Min `0`: `1.00×`
     - Min `5`: `3.05×`
     - Min `10`: `6.70×`
     - Min `15`: `11.95×`
     - Min `20`: `18.80×`
   - **Densidad y enemigos (`v0.13.4`):** `MAX_ENEMIES = 125`, piso de oleada `0.20s`, `batchSize = 4` después de `12:00` y `Bruto` a `60 px/s`. Jefes conservan `baseHp: 480` y `bossLevelScale: 0.07` (ya escalan **`+16%` a `+48%` real** solo con la curva global).
   - **Velocidad enemiga acotada:** nunca superar el `72%` de la velocidad base del jugador en enemigos comunes (solo flanqueadores puntuales o embestidas telegrafiadas pueden igualarla temporalmente).

### 2.2 Reglas de Justicia Absoluta (Innegociables)
- **Telegrafiado mínimo:** todo ataque rápido, embestida de jefe, disparo en abanico o explosión enemiga debe avisar visualmente en `#F2506E` (carmesí) al menos **`0.55s – 0.85s`** antes de golpear (fijando su trayectoria antes del aviso para que un paso lateral siempre lo esquive).
- **Hitbox justa (regla *bullet hell*):** el radio de colisión de daño del jugador debe ser ligeramente menor (`~75–80%`, ej. `~9.5 px` sobre sprite de `13 px`) que su silueta visual; rozar un borde nunca debe sentirse como un golpe injusto.
- **Cero muertes en 1 frame:** tras perder `1 ♥`, el jugador recibe **`≥ 1.0s` de invulnerabilidad**, una onda expansiva que empuja enemigos cercanos y **limpia proyectiles enemigos en un radio de `140 px`** alrededor del héroe.
- **Sin daño propio (*self-damage*):** las armas explosivas del jugador nunca lo dañan a sí mismo.
- **Curación escasa pero ganada:** no regalar corazones todo el tiempo (mata la tensión), pero permitir recuperación táctica acotada (mejora de vitalidad, pasivas con cooldown largo `≥ 25s` o Tomos al maxear).

### 2.2.1 Garantía de Proyectiles Esquivables (Cero "Sopa de Balas" Imposible de Caminar)
Para que **nunca** ocurra que una build bien armada reciba daño inevitable por saturación de pantalla:
1. **Tope de tiradores simultáneos:** los enemigos a distancia nunca superan **`25%`** de la composición de una oleada ni **`12` tiradores vivos a la vez** (y máx. `2–3` Lanceros simultáneos).
2. **Tope global de proyectiles enemigos (`MAX_ENEMY_BULLETS`):**
   - Máximo **`16`** proyectiles simultáneos provenientes de enemigos comunes.
   - Hasta **`26`** proyectiles totales únicamente durante patrones ordenados de un Jefe (donde los huecos son geométricos y predecibles).
3. **Director de Fuego Escalonado:** como máximo **`1` enemigo común puede iniciar un disparo cada `0.19s`** (impide que 8 enemigos disparen el mismo frame creando una pared cerrada desde todos los ángulos, manteniendo ritmo ágil que premia esquivar y usar el Dash).
4. **Distancia, Velocidad y Dash Estilo *Hades*:**
   - Ningún enemigo común dispara a quemarropa (**distancia mínima `≥ 115 px`**) ni desde la oscuridad total (**máxima `≤ lightRadius + 95 px`**).
   - Velocidad de orbes comunes: **`180 – 200 px/s`** (`eyebat 198 px/s`, `cultist 182 px/s` — `+28%` vs v0.9, aún `< 205 px/s` de caminata normal; exige soltar disparo o usar Dash ante ráfagas).
   - **Dash táctico (`Espacio` / `Shift` / botón móvil `D`):** `1` carga base (`2` máx. con *Tomo del Paso Espectral*), **`4.5s` CD** (**Hard Cap `≥ 2.4s`** para impedir spam estilo *Hina*), impulso `0.18s` (`~120 px`), **`0.22s` i-frames** que no se cortan al disparar y ecos automáticos según tu build elemental.
   - Telegrafiado de disparo obligatorio: `0.45s` orbe simple (`3.3s` cadencia), `0.60s` abanico de 3 (`2.85s` cadencia), `0.75s` láser del Lancero (con mira fija durante los últimos `0.55s`).
5. **Pasillos de Escape Matemáticos:**
   - Todo abanico/anillo de proyectiles debe dejar un **hueco transitable `≥ 48 px`** (`> 2.5×` la hitbox del jugador).
   - Las zonas de maldición en el suelo (`0.90s` de aviso, radio `≤ 55 px`) nunca cierran los 360° alrededor del jugador (siempre dejan un sector libre `≥ 120°`).
   - La explosión del Espectro Volátil (`0.80s` de aviso, radio `≤ 62 px`) siempre da tiempo de salir caminando incluso mientras disparás.
6. **Duelo Limpio contra Jefes:** mientras hay un Jefe activo, la cadencia de disparo de los tiradores comunes se reduce un **`70%`** para que las balas aleatorias no arruinen los huecos limpios del patrón del Jefe.

### 2.3 Ritmo en 4 Actos ("Tensión y Alivio")
| Acto | Ventana | Objetivo de Pacing | Qué introduce |
| :--- | :---: | :--- | :--- |
| **I. Despertar** | `00:00 – 03:30` | Enganchar rápido, cero aburrimiento | Primer Level-Up en `15–20s`; Sombras y Ojos Errantes; definir rama principal |
| **II. Especialización** | `03:30 – 09:00` | Exigir coherencia de build | Cultistas, Brutos, 1er Jefe y primeras **Sinergias** |
| **III. Medianoche** | `09:00 – 15:00` | Pico de adrenalina + gran recompensa | Formaciones, Élites, Jefes intermedios y **Evolución de Arma (Nvl 15)** |
| **IV. El Alba** | `15:00 – 20:00` | Examen final de la build completa | Oleadas densas + **Jefe Final (`18:30`)** + resistencia final hasta `00:00` |

> **Valles de Respiro:** al derrotar a un Jefe o superar un cerco especial, reducir la tasa de aparición un `25%` durante `8–12s` para que recoger XP y elegir recompensas se sienta limpio y gratificante.

---

## 3. Presupuestos Matemáticos (*Power Budgets*)

### 3.1 Presupuesto de Armas (Nivel 1, sin mejoras)
Todas las armas se miden por su **DPS Sostenido** (incluyendo recarga):

`DPS_sostenido = (damage × projectilesPerShot × magazineSize) / ((magazineSize - 1) / fireRate + reloadTime)`

| Perfil de Arma | Corredor de `DPS_sostenido` | Justificación de Balance |
| :--- | :---: | :--- |
| **Auto-apuntado / Invocación** *(ej. Grimorio Murciélago)* | `48 – 62 DPS` | Casi 100% de acierto y libertad total para esquivar |
| **Equilibrada / Media distancia** *(ej. Revólver, Arco)* | `55 – 68 DPS` | Precisa y confiable en cualquier situación |
| **Alta cadencia / Dispersión** *(ej. Subfusiles)* | `62 – 74 DPS` | Menor precisión y poco empuje; brilla activando efectos |
| **Perforante / Lenta** *(ej. Ballesta)* | `45 – 58 DPS` *(1 objetivo)* | Multiplica su valor con `pierce ≥ 3` (`130+` en fila) |
| **Corto alcance / Riesgo / AoE** *(ej. Escopeta, Granadas, Guadaña)* | `70 – 85 DPS` *(potencial)* | Exige acercarse o calcular recargas; dispersión castiga distancia |

**Requisitos obligatorios de cualquier arma nueva:**
1. **Pasiva única desde el segundo 0** (sin sistema de personajes aparte; la personalidad vive en el arma).
2. **Al menos 1 debilidad clara** que el jugador pueda compensar con su build (cargador chico, poco empuje, recarga larga o corto alcance).
3. **2 Evoluciones al Nivel 15** con enfoques distintos (no "una buena y una mala").

### 3.2 Regla Antipenalización para Daño Elemental e Invocaciones
> **Prohibido** escalar daño elemental (Rayo, Fuego, Explosión) únicamente con el daño de **1 proyectil individual** (`stats.damage`), porque penaliza injustamente a armas multi-perdigón (Escopeta) o lentas (Ballesta).

**Fórmula obligatoria de Daño Elemental:**
- `DañoElemental = DañoBaseRama(nivel) + min(TopeBonus, DañoTotalPorDisparo × FactorEscala)`
  - Donde `DañoTotalPorDisparo = damage × projectilesPerShot` (con tope para evitar explosiones infinitas con +6 proyectiles).
- **Normalización de disparos por activación (*Proc Budget*):**
  - Efectos "cada `N` disparos" deben usar daño base moderado para que armas rápidas (`SMG`) destaquen por **frecuencia**, mientras que efectos "al recargar / última bala" o con escala de `DañoTotalPorDisparo` permitan que armas lentas (`Escopeta`, `Ballesta`, `Granadas`) brillen por **impacto**.

### 3.3 Presupuesto de Ramas (`Tier 1 → Tier 2 → Tier 3`) y Sinergias
- **Escalado aditivo dentro de la misma categoría**, multiplicativo solo entre categorías distintas (`Daño × Cadencia × Proyectiles`) para impedir crecimientos descontrolados.
- **Presupuesto por nodo:**
  - **Tier 1 (Base de rama):** `+18% a +28%` de poder efectivo o habilitación de una mecánica central.
  - **Tier 2 (Especialización, 2 caminos):** `+25% a +38%` condicional (premia combinar con tu arma/rama).
  - **Tier 3 (Remate):** `+35% a +50%` con cambio notable de estilo de juego.
  - **Sinergia (fusión de 2 nodos):** `+40% a +65%` de impacto **o** mecánica transformadora con **trade-off real** (ej. *Mini-Cargador*: mitad de munición a cambio de `+85%` velocidad de recarga y `+55%` daño).
- **Cero mejoras "trampa":**
  - Ninguna mejora puede tardar más de `5s` en mostrar efecto tangible al elegirla.
  - La descripción en pantalla debe indicar explícitamente qué escala con qué (sin textos ambiguos).

### 3.4 Límites Duros (*Hard Caps* de Balance y 60–120 FPS)
Ninguna combinación de mejoras, sinergias o runas permanentes puede cruzar estos topes:

| Parámetro | Límite Duro | Motivo |
| :--- | :---: | :--- |
| `reloadTime` mínimo | `≥ 0.28s` | Evita bucles infinitos de efectos de recarga por frame |
| `dashCooldown` mínimo | `≥ 2.4s` *(base `4.5s`)* | Mantiene el Dash deliberado estilo *Hades II*, evitando invulnerabilidad infinita |
| Ralentización por Escarcha (comunes) | `≤ 60%` | Permite controlar hordas sin anular el juego |
| Ralentización por Escarcha (Jefes) | `≤ 30%` *(duración `≤ 0.8s`)* | Evita congelar jefes permanentemente |
| Daño por `% HP máximo` a Jefes | `≤ 2%` por activación *(cooldown `≥ 2.0s` por jefe)* | Impide derretir jefes instantáneamente |
| Recarga gratuita de balas / curación por proc | Cooldown interno obligatorio (`≥ 0.45s` balas / `≥ 25s` corazón) | Evita fuego o vida infinitos sin riesgo |
| Escudo Sagrado (cooldown mínimo tras reducciones) | `≥ 22s` | Evita invulnerabilidad casi permanente en Acto IV |
| Pasivas de arma y procs por disparo (Vórtice, Chispa, Bola de Fuego) | Vórtice Lunar acumulable al vaciar cargador (`1.75s`, radio `80 px`, tracción gradual `55→105 px/s` tope `115 px/s`, Jefes máx. `28 px/s`, fatiga `1.5s → 1.4s` al `30%`); cooldowns internos (`Chispa ≥ 0.22s`, `Bola ≥ 0.55s`, `Último Aliento ≥ 0.80s`) | Permite builds divertidas sin bucles infinitos de control ni bloqueo de Jefes |
| Daño plano en mejoras (`+X` por bala) | **Prohibido en mejoras globales** (usar `%` relativo) | Evita multiplicar desproporcionadamente a `SMG` / `Escopeta` |
| Velocidad del jugador máxima | `≤ 390 px/s` | Mantiene legible el mapa, la cámara y el control táctil |
| Pisos seguros de Trade-Off (*Kiss-Curse*) | `maxHearts ≥ 1`, `magazineSize ≥ 1`, `damage ≥ 25%` base, `fireRate ≥ 0.45/s`, `lightRadius ≥ 115 px`, `firingMoveFactor ≥ 0.42`, `bounces ≤ 8` | Impide que apilar castigos/pactos trabe el arma o deje la pantalla ilegible |
| Enemigos / Balas jugador / Gemas / Partículas / Textos simultáneos | Caps estrictos en `GameEngine` (`MAX_PLAYER_BULLETS = 160`, `MAX_GEMS = 95`, `MAX_ENEMIES = 110`) | Garantiza **60–120 FPS** constantes en navegador y móvil |

### 3.5 Objetivo de *Time-To-Kill* (TTK) por Enemigo
Si al probar una build promedio los tiempos se salen de estas bandas, hay que recalibrar:
- **Enemigo básico (Sombra):** `0.2s – 0.6s` (`1–2` disparos al inicio; nunca esponja).
- **Tiradores / Especiales (Ojo, Cultista):** `0.8s – 1.8s` (amenazan si los ignorás, caen rápido si los enfocás).
- **Brutos / Élites:** `2.5s – 5.0s` (crean presión real y obligan a reposicionarte).
- **Jefes:** `15s – 30s` (combate memorable y tenso; ni trivial de 2s ni eterno de 2 minutos).

---

## 4. Protección Anti-RNG, Afinidad Orgánica y Tomos de Jefe

Para evitar tanto el azar frustrante como las partidas siempre idénticas:
1. **Rerolls por partida:** `2` rerolls base (`4` con Revólver, `+4` extra con *Tomo del Estratega*).
2. **Pool con Probabilidad Ponderada (3 Familias: `weapon / elemental / summon` — 13 Ramas · 52 Nodos · 18 Sinergias):**
   - Incluye 8 ramas clásicas + 2 ramas de intercambio de estadísticas (*Pacto de Cristal* para Glass Cannon y *Sobremarcha* para cadencia/rebotes/ráfagas) con ventajas `▲` y castigos `▼` explícitos.
   - Al sortear cartas de Level-Up, cada nodo recibe peso dinámico sin forzar el 100%:
     - **`1.0×`** rama nueva (`T1`).
     - **`2.4×`** continuación (`T2`/`T3`) de una rama ya abierta.
     - **`3.2×`** (`4.0×` si también es rama activa) carta que completa una **Sinergia**.
     - **`× 1.4`** afinidad suave hacia el estilo predominante (*Estadísticas/Armas* vs *Elemental/Invocaciones*).
3. **Cofre de Jefe de 3 Recompensas Exclusivas (4 hitos: `04:00`, `08:00`, `12:00`, `16:00`):**
   - Cada cofre ofrece **3 opciones exclusivas** (con guardia anti-misclick `400ms` y `+50 Almas`):
     - **✦ Tomo Directo (4 variantes):** potencia ofensiva o cierra sinergias.
     - **◈ Tomo Táctico / Indirecto (4 variantes):** economía de build (*Estratega* 4 opciones/Level-Up, *Relojero* `-25%` CDs, *Imán Abisal*, *Bastión Vivo*).
     - **☠ Pacto Maldito (6 variantes, `~65%` chance y garantizado en los primeros 2 Jefes):** multiplicadores extremos o mecánicas de alto riesgo (*Cristal `1 ♥`*, *Cañón Colosal*, *Rebote Frenético*, *Recámara Rota*, *Eclipse Ciego*, *Postura Firme*) que premian habilidad e intelecto de build.
4. **Visibilidad de Sinergias:** toda carta que complete una Sinergia muestra `★ DESBLOQUEA <SINERGIA>` y todo el árbol de 13 ramas + 18 sinergias + Tomos activos es consultable en el Códice (`MI BUILD Y RAMAS`).
5. **Dificultad escalable opcional (futuro — "Noches I a V"):** para jugadores expertos que ya dominan la noche normal, agregar modificadores claros y elegibles con bonus de almas, sin arruinar el modo estándar para jugadores nuevos.

---

## 5. Bestiario Progresivo por Actos (Variedad Real de Enemigos)

Para que la partida se sienta viva del minuto 0 al 20 (en lugar de ver los mismos 4 enemigos desde el minuto 2), cada Acto introduce arquetipos con **silueta única en la paleta de 5 colores**, **rol táctico propio** y **contrajugada clara**:

| Acto (Minutos) | Enemigo | Rol Táctico | Contrajugada / Decisión del Jugador |
| :--- | :--- | :--- | :--- |
| **I (`00:00–04:00`)** | **Sombra** | Perseguidor base en grupo | Mantener distancia y farmear XP inicial |
| **I (`00:00–04:00`)** | **Ojo Errante** | Tirador de orbe único `#F2506E` | Movimiento lateral constante |
| **I (`02:00+`)** | **Acechador Nocturno** | Enjambre rápido de baja vida en grupos de 3–4 | Cubrir flancos; castiga quedarse quieto disparando |
| **II (`04:00+`)** | **Cultista** | Mantiene rango y dispara abanico de 3 orbes telegrafiados | Esquivar entre huecos y priorizarlo antes de que se acumulen |
| **II (`04:00+`)** | **Bruto** | Tanque lento que absorbe balas y escuda tiradores detrás | Perforación, explosiones o rodearlo |
| **II (`06:00+`)** | **Espectro Volátil** | Corre hacia vos; al morir telegrafía explosión (`0.75s` en `#F2506E`) | **Riesgo/recompensa:** matarlo en medio de la horda daña monstruos cercanos si salís del radio a tiempo |
| **III (`09:00+`)** | **Bastión (Escudado)** | Resistente frontalmente (`-50%` daño directo de frente) | Usar Rayos, Explosiones, Perforación, Invocaciones o flanquearlo |
| **III (`10:30+`)** | **Acólito de Aura (Élite Soporte)** | Emite anillo `#57705D` que acelera `+25%` a enemigos cercanos | Objetivo prioritario inmediato dentro de la horda |
| **IV (`14:30+`)** | **Lancero del Eclipse** | Apunta una línea láser telegrafiada (`0.70s`) y dispara virote veloz | Desplazamiento perpendicular rápido |

### Eventos de Formación Espacial (sin aumentar HP injustamente)
Cada `2–3` minutos se intercalan eventos breves que rompen la rutina de "caminar en círculo":
- **Cerco de Sombras:** anillo circular que se cierra lentamente alrededor del jugador (te obliga a concentrar fuego en un sector para abrir brecha).
- **Pinza de Acechadores:** dos grupos rápidos desde flancos opuestos.
- **Mini-Élites intermedios** (`06:30`, `11:30`, `16:00`): versión potenciada con aura visible que suelta lluvia de gemas `#F3D7BF` sin robarle protagonismo a los 4 Jefes.

---

## 6. Arquitectura de Jefes Épicos (Sentirse como un Boss y Recompensa Satisfactoria)

En lugar de repetir el mismo enemigo gigante cada 90 segundos, cada Acto culmina con **1 Jefe Único con identidad propia, barra de HP dedicada en el HUD y 2 Fases de combate** (`Fase 1` y `Fase Furiosa < 50% HP`):

| Minuto | Jefe | Identidad y Patrones (todos telegrafiados `≥ 0.60s` en `#F2506E`) | Cambio de Fase (`< 50% HP`) |
| :--- | :--- | :--- | :--- |
| **`04:00`** | **El Vigía Abisal** | Flota a media distancia; alterna **abanico de 5 orbes** + **embestida lineal veloz** | Invoca 4 Ojos Errantes y dispara doble abanico cruzado |
| **`09:00`** | **El Coloso de Espinas** | **Salto sísmico** con círculo de impacto + onda expansiva, y **embestida pesada** que suelta proyectiles laterales | Encadena 2 embestidas seguidas con pausa corta telegrafiada |
| **`14:00`** | **La Tejedora del Eclipse** | Invoca **anillo de Sombras** + coloca **3 zonas de maldición** en el suelo (`0.85s` de aviso) + teletransporte corto | Acelera zonas de maldición y emite espiral lenta con huecos esquivables |
| **`18:30`** | **Heraldo de la Noche Eterna** *(Jefe Final)* | Combina **patrón en cruz**, **embestida doble** y **anillo expansivo con brechas claras** | Modo *Eclipse*: ritmo intenso pero limpio hasta la victoria final |

### Reglas Obligatorias de Experiencia de Jefe (Antes, Durante y Después)
1. **Entrada con presencia:**
   - Banner dramático (`⚠ JEFE: <NOMBRE>`) + sonido grave chiptune + **barra de vida del jefe fija arriba del HUD** (con marca visible en el `50%` de cambio de fase).
   - Durante el duelo, bajar un `35%` el spawn de enemigos comunes para que el combate sea **claro, táctico y justo** (que pierdas contra el jefe, no por basura aleatoria).
2. **Muerte memorable (*Game Juice* de victoria):**
   - **Micro hit-stop / cámara lenta (`0.22s`)** al golpe de gracia + **onda expansiva luminosa (`#F3D7BF` / `#F2506E`)** que limpia/empuja enemigos cercanos y borra proyectiles enemigos en pantalla.
   - **Fanfarria de triunfo** + banner `★ JEFE DERROTADO`.
3. **Recompensa que se siente GANADA:**
   - **Lluvia física de cristales de XP (`#F3D7BF`)** alrededor del cuerpo del jefe.
   - **Tomo del Jefe con elección real:** el cofre no da solo 1 premio pasivo al azar; ofrece elegir entre **2 recompensas poderosas** (ej. una Reliquia/Sinergia instantánea vs. mejora doble + recuperación de `1 ♥` si estás herido) + bonus grande de Almas.
   - **Valle de respiro (`10s`):** tasa de spawn reducida un `25%` justo al vencerlo para recoger las gemas y disfrutar el salto de poder.

---

## 7. Bichos Especiales Raros (Sub-Jefes de Reliquia) y Ascensiones de Sinergia

Sistema diseñado para dar **esperanza real mientras limpiás oleadas**, generar momentos épicos muy poco frecuentes y premiar al jugador que construyó su build con intención:

### 7.1 Aparición, Rareza y Presencia
- **Frecuencia estricta (muy rara, nunca rutinaria):**
  - **Bloqueado antes del min `02:30`** (primero se establece el ritmo base).
  - **Máximo `1–2` apariciones por partida completa de 20 min** (promedio `~1.3`, con *pity* justo antes del min `14:00` si el jugador limpió activamente).
  - **Vínculo con limpieza activa:** matar enemigos carga un umbral interno (*Eco Nocturno*); limpiar agresivamente aumenta la probabilidad de invocar uno en la siguiente ventana (`12%–18%` por chequeo cada 45s), recompensando jugar activo y no solo correr.
- **Presencia inconfundible (Paleta de 5 colores):**
  - Sonido distintivo + aviso `✦ PRESENCIA RARA DETECTADA` + flecha direccional discreta en el borde de pantalla (`#F3D7BF`) si está fuera de vista.
  - Silueta única con corona/cristal en `#F3D7BF` y destellos `#F2506E`.

### 7.2 Dificultad de Sub-Jefe (Complicado pero Justo)
- **Vida:** `35%–45%` de un Jefe del mismo minuto (**TTK objetivo: `6s – 11s`** de fuego concentrado).
- **2 Variantes Tácticas:**
  1. **Portador Carmesí (Agresivo):** alterna micro-embestida telegrafiada (`0.65s`) + anillo de 6 orbes lentos con huecos amplios.
  2. **Relicario Errante (Táctico):** se reposiciona cada `3.5s` con aviso visual e invoca 2 guardias Sombras; si pasa `35s` sin ser derrotado empieza a desvanecerse con aviso claro los últimos `8s` (riesgo/recompensa: decidir si romper la horda para cazarlo).
- **Reglas de justicia:** telegrafiado `≥ 0.60s` en `#F2506E`, Escarcha acotada (`≤ 35%`), y al morir libera una pequeña onda limpia-proyectiles `#F3D7BF` + fanfarria especial.

### 7.3 Recompensas Exclusivas (Alivio Táctico vs. Ascensión de Sinergia)
Al caer, suelta una **Reliquia del Eclipse (`#F3D7BF`)** que nunca rompe la curva por sí sola, pero premia enormemente el riesgo:

1. **Reliquias Únicas de Alivio (siempre disponibles, impacto acotado en oleada):**
   No multiplican desmedidamente el DPS general; hacen las oleadas más llevaderas y tácticas (a elegir 1 de 2):
   - *Eco del Farol:* `+28%` luz/imán + cada `25` gemas recogidas emite una onda de empuje defensiva.
   - *Sello de Respiro:* recupera `1 ♥` al instante y reduce `20%` cooldowns defensivos (escudo/invulnerabilidad).
   - *Pólvora Espectral:* bajas cercanas tienen `15%` de devolver 1 bala directa al cargador (con cooldown interno `≥ 0.35s`).
   - *Marca del Cazador:* `+20%` daño exclusivo contra Élites, Sub-Jefes y Jefes (ayuda en picos sin trivializar la horda).
2. **★ Ascensión de Sinergia (Drop Mítico EXCLUSIVO de Bichos Especiales):**
   - **Requisito:** el jugador **ya debe tener al menos 1 Sinergia desbloqueada** (premia haber planeado bien la build).
   - **Probabilidad:** `45%` en el 1er Bicho Especial (y garantizada en el 2do si todavía no ascendiste ninguna).
   - **Tope estricto:** **máximo `1` Sinergia Ascendida por partida** (se siente legendaria e irrepetible sin arruinar el desafío del Jefe Final).
   - **Regla de grafo simétrico de Sinergias:** cada una de las 8 ramas participa en exactamente **2 Sinergias** con ramas distintas y todas requieren solo nodos **`T1/T2`** (nunca `T3`) para poder desbloquearlas en Acto II–III y optar a ascenderlas:
     1. **Mini-Cargador** (`Recarga T2a` + `Multiplicación T2a`) → **`★ Calibre Absoluto`**
     2. **Tormenta de Recarga** (`Recarga T1` + `Rayo T2a`) → **`★ Tempestad del Alba`**
     3. **Sobrecarga** (`Rayo T1` + `Fuego T2b`) → **`★ Detonación Solar`**
     4. **Fuego Helado** (`Fuego T2a` + `Escarcha T2a`) → **`★ Cataclismo Criomántico`**
     5. **Paso Glacial** (`Escarcha T2b` + `Supervivencia T1`) → **`★ Ventisca Eterna`**
     6. **Fortaleza Espectral** (`Supervivencia T2a` + `Invocaciones T2a`) → **`★ Égida del Eclipse`**
     7. **Prisma Perforante** (`Invocaciones T2b` + `Balística T2b`) → **`★ Haz Dimensional`**
     8. **Lluvia de Astillas** (`Balística T2a` + `Multiplicación T2b`) → **`★ Tormenta de Esquirlas`**
   - **Salto de poder (*Permiso de God Run*):** **`+65% a +95%` de daño/espectáculo sobre esa Sinergia específica** para que conectar Arma + Sinergia + Evolución Nvl 15 + ★ Ascensión se sienta genuinamente como **"romper la run"** sin derretir al Jefe Final en 1 segundo; los *Hard Caps* en este nivel protegen únicamente los **60–120 FPS** y evitan inmortalidad AFK, sin apagar el clímax ofensivo del combo.

---

## 8. Checklist Obligatoria al Agregar Contenido Nuevo

Antes de aprobar un PR/commit que agregue un arma, mejora, sinergia o enemigo:
- [ ] **Arma nueva:** `DPS_sostenido` dentro de su corredor (§3.1), pasiva activa desde el segundo 0, debilidad clara y 2 evoluciones equilibradas.
- [ ] **Mejora / Sinergia nueva:** cumple presupuesto del Tier (§3.3), respeta todos los *Hard Caps* (§3.4), descripción clara sin ambigüedades y no penaliza armas lentas/escopeta (§3.2); si es Sinergia, definir su variante **★ Ascendida** exclusiva de Bichos Especiales (§7.3).
- [ ] **Enemigo / Sub-Jefe / Jefe nuevo:** respeta la fórmula de escalado y TTK (§2.1, §3.5), tiene rol/contrajugada única (§5), telegrafiado `≥ 0.55s` en `#F2506E`; si es Jefe, cumple 2 fases + barra HUD + muerte satisfactoria + Tomo elegible (§6); si es Bicho Especial, respeta tope `1–2`/run y `TTK 6–11s` (§7).
- [ ] **Rendimiento y Estética:** usa estrictamente la paleta de 5 colores (`#252130`, `#2B3346`, `#57705D`, `#F3D7BF`, `#F2506E`) y respeta los caps de renderizado (`DawnRenderCache` / 60–120 FPS).
- [ ] **Tests de Invariantes de Balance:** agregar/actualizar tests unitarios deterministas en `engine/*.spec.ts` verificando límites duros, DPS y reglas de sinergia.
