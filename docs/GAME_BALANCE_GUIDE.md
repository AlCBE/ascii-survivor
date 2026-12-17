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
5. **Satisfactorio:** alternar picos de tensión (cercos, élites, jefes) con recompensas explosivas (sinergias, Tomos, evolución de arma y breves valles de respiro).

---

## 2. Arquitectura de Dificultad Justa (Cómo subir el reto sin frustrar)

### 2.1 Escalar por Comportamiento y Presión Espacial, NO solo por HP
Multiplicar la vida de enemigos sin cambiar su comportamiento vuelve el juego aburrido. La dificultad debe crecer combinando 4 palancas en orden de prioridad:

1. **Patrones y Formaciones:** introducir enemigos que obliguen a tomar decisiones espaciales:
   - *Enjambres rápidos* → exigen limpieza de área / retroceso.
   - *Tiradores con ráfaga telegrafiada* → prohíben quedarse quieto.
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
   - **Fórmula objetivo por minuto `m`:**
     `HP(m) = baseHp × (1 + 0.22 × m + 0.018 × m²)`
     - Min `0`: `1.00×`
     - Min `5`: `2.55×`
     - Min `10`: `5.00×`
     - Min `15`: `8.35×`
     - Min `20`: `12.60×`
   - **Velocidad enemiga acotada:** nunca superar el `72%` de la velocidad base del jugador en enemigos comunes (solo flanqueadores puntuales o embestidas telegrafiadas pueden igualarla temporalmente).

### 2.2 Reglas de Justicia Absoluta (Innegociables)
- **Telegrafiado mínimo:** todo ataque rápido, embestida de jefe, disparo en abanico o explosión enemiga debe avisar visualmente en `#F2506E` (carmesí) al menos **`0.55s – 0.85s`** antes de golpear.
- **Hitbox justa (regla *bullet hell*):** el radio de colisión de daño del jugador debe ser ligeramente menor (`~80%`) que su silueta visual; rozar un borde nunca debe sentirse como un golpe injusto.
- **Cero muertes en 1 frame:** tras perder `1 ♥`, el jugador recibe **`≥ 1.0s` de invulnerabilidad** y una onda expansiva que despeja contacto inmediato.
- **Sin daño propio (*self-damage*):** las armas explosivas del jugador nunca lo dañan a sí mismo.
- **Curación escasa pero ganada:** no regalar corazones todo el tiempo (mata la tensión), pero permitir recuperación táctica acotada (mejora de vitalidad, pasivas con cooldown largo `≥ 25s` o Tomos al maxear).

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
| Ralentización por Escarcha (comunes) | `≤ 60%` | Permite controlar hordas sin anular el juego |
| Ralentización por Escarcha (Jefes) | `≤ 30%` *(duración `≤ 0.8s`)* | Evita congelar jefes permanentemente |
| Daño por `% HP máximo` a Jefes | `≤ 2%` por activación *(con cooldown `≥ 1.5s`)* | Impide derretir jefes instantáneamente |
| Recarga gratuita de balas / curación por proc | Cooldown interno obligatorio (`≥ 0.35s` balas / `≥ 25s` corazón) | Evita fuego o vida infinitos sin riesgo |
| Velocidad del jugador máxima | `≤ 390 px/s` | Mantiene legible el mapa, la cámara y el control táctil |
| Enemigos / Gemas / Partículas / Textos simultáneos | Caps estrictos en `GameEngine` | Garantiza **60–120 FPS** constantes en navegador y móvil |

### 3.5 Objetivo de *Time-To-Kill* (TTK) por Enemigo
Si al probar una build promedio los tiempos se salen de estas bandas, hay que recalibrar:
- **Enemigo básico (Sombra):** `0.2s – 0.6s` (`1–2` disparos al inicio; nunca esponja).
- **Tiradores / Especiales (Ojo, Cultista):** `0.8s – 1.8s` (amenazan si los ignorás, caen rápido si los enfocás).
- **Brutos / Élites:** `2.5s – 5.0s` (crean presión real y obligan a reposicionarte).
- **Jefes:** `15s – 30s` (combate memorable y tenso; ni trivial de 2s ni eterno de 2 minutos).

---

## 4. Protección Anti-RNG y Toma de Decisiones en Level-Up

Para evitar la frustración típica de los roguelites (no encontrar piezas de tu build):
1. **Rerolls por partida:** `2` rerolls base por partida (modificables por armas como el Revólver).
2. **Pool inteligente (sin dilución):**
   - Mantener el total de ramas activas acotado (`≤ 8` ramas simultáneas).
   - Al generar las 3 cartas de Level-Up, cuando el jugador ya abrió ramas o tiene sinergias listas:
     - Priorizar al menos **1 carta que avance una rama activa o desbloquee una Sinergia**, dejando las otras 2 para decidir entre profundizar, cubrir una debilidad del Triángulo de Build o pivotar.
3. **Visibilidad de Sinergias:** toda carta que complete una Sinergia debe mostrar claramente el aviso `★ DESBLOQUEA <SINERGIA>`.
4. **Dificultad escalable opcional (futuro — "Noches I a V"):** para jugadores expertos que ya dominan la noche normal, agregar modificadores claros y elegibles (más velocidad de proyectiles enemigos, élites antes, jefes con patrón extra) con bonus de almas, sin arruinar el modo estándar para jugadores nuevos.

---

## 5. Checklist Obligatoria al Agregar Contenido Nuevo

Antes de aprobar un PR/commit que agregue un arma, mejora, sinergia o enemigo:
- [ ] **Arma nueva:** `DPS_sostenido` dentro de su corredor (§3.1), pasiva activa desde el segundo 0, debilidad clara y 2 evoluciones equilibradas.
- [ ] **Mejora / Sinergia nueva:** cumple presupuesto del Tier (§3.3), respeta todos los *Hard Caps* (§3.4), descripción clara sin ambigüedades y no penaliza armas lentas/escopeta (§3.2).
- [ ] **Enemigo / Jefe nuevo:** respeta la fórmula de escalado y TTK (§2.1, §3.5), tiene telegrafiado `≥ 0.55s` en `#F2506E` y aporta una decisión espacial nueva.
- [ ] **Rendimiento y Estética:** usa estrictamente la paleta de 5 colores (`#252130`, `#2B3346`, `#57705D`, `#F3D7BF`, `#F2506E`) y respeta los caps de renderizado (`DawnRenderCache` / 60–120 FPS).
- [ ] **Tests de Invariantes de Balance:** agregar/actualizar tests unitarios deterministas en `engine/*.spec.ts` verificando límites duros, DPS y reglas de sinergia.
