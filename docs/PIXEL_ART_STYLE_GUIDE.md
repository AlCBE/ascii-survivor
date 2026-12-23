# Guía Maestra de Pixel Art y Dirección de Arte (Nano Banana) — ASCII SURVIVOR

> **Propósito:** Establecer un estándar profesional, determinista y libre de improvisación para generar, post-procesar y aprobar todo el arte pixel-art de **ASCII SURVIVOR** usando **Nano Banana** (`image-generator`).  
> Todo sprite de personaje, monstruo, jefe, arma o emblema de carta debe cumplir el 100% de estas reglas antes de integrarse al proyecto. Si un activo falla cualquier regla de la [Sección 9 (Checklist QA)](#9-checklist-obligatoria-de-control-de-calidad-qa-artístico), **se corrige o se descarta**.

---

## 1. Referencia Estética y Nivel de Pixel Art (*20 Minutes Till Dawn*)

El objetivo artístico de **ASCII SURVIVOR** emula la disciplina visual de ***20 Minutes Till Dawn*** (flanne): **terror gótico/lovecraftiano minimalista en baja resolución, alto contraste y lectura instantánea en medio del caos**.

### Qué define ese nivel profesional de pixel art
- **Baja resolución real (Low-Res Nítido):** sprites compactos (`20×20` a `32×32` en criaturas/héroe, `48×48` a `64×64` en jefes) escalados por un **factor entero exacto (`2×`)** sin suavizado (`imageSmoothingEnabled = false`). Cada píxel es intencional.
- **Siluetas por encima del detalle microscópico:** con 60+ enemigos en pantalla y poca luz, el ojo humano lee **formas externas y ojos brillantes**, no texturas complejas.
- **Restricción extrema de color:** la atmósfera nocturna nace de usar **solo 5 colores**, reservando el crema luminoso (`#F3D7BF`) para el jugador/amenazas críticas y el carmesí (`#F2506E`) para ojos, peligro, sangre y poder maldito.

### Los 7 errores del pixel art generado por IA (y cómo este documento los bloquea)
| Error típico de IA ("hecho al azar") | Por qué arruina el juego | Regla obligatoria que lo elimina |
| :--- | :--- | :--- |
| **1. Mixels** (píxeles de distinto tamaño en la misma imagen o entre sprites) | Hace que el juego parezca un collage barato | **Ley de Texel Único** (§3): grilla lógica fija + escala entera `2×` uniforme |
| **2. Deriva de paleta y antialiasing** (grises, rosados o bordes semitransparentes) | Rompe la paleta de 5 colores y ensucia el Canvas | **Cuantizador estricto + alfa binario** (§2 y §6) |
| **3. *Pillow Shading*** (sombrear todo el borde interno alrededor) | Aplana el volumen y delata arte amateur | **Luz fija Noroeste (arriba-izquierda)** (§4.2) |
| **4. Perspectivas mezcladas** (unos bichos cenitales, otros de perfil 2D) | Rompe la cohesión del mundo | **Perspectiva fija Top-Down 3/4 (~35°)** (§4.1) |
| **5. Ruido de píxeles sueltos (*noise* / *orphans*)** | Ilegible en movimiento y en celulares | **Limpieza de píxeles huérfanos + clústeres limpios** (§4.3 y §6) |
| **6. Desbalance visual / falta de jerarquía** (enemigo común más llamativo que el Héroe o el Jefe) | Causa muertes injustas por confusión visual | **Presupuesto de Color por Jerarquía** (§2.2) |
| **7. Inconsistencia entre tandas** (cada prompt sale con un trazo distinto) | Parece dibujado por 10 artistas distintos | **Lámina Maestra Ancla + Grillas Temáticas** (§5.1 y §5.2) |

---

## 2. Constitución de Color y Presupuesto de Valor

### 2.1 Paleta Nocturna Estricta (5 Colores Exactos — Cero Excepciones)
Ningún sprite final puede contener un solo píxel fuera de estos 5 valores hexadecimales (más transparencia total `#00000000`):

| Token | Hex | Luminosidad (Rol de Valor) | Función Artística Obligatoria |
| :--- | :---: | :--- | :--- |
| `--dawn-void` | `#252130` | **Muy Oscuro (Valor 1)** | Contorno exterior de `1 px`, sombras profundas, oquedades, cavidades oculares |
| `--dawn-slate` | `#2B3346` | **Oscuro Medio (Valor 2)** | Cuerpos de monstruos sombríos, túnicas, metal oscuro, volumen secundario (y color del suelo) |
| `--dawn-sage` | `#57705D` | **Medio Neutro (Valor 3)** | Quitina/piel orgánica de enemigos, armaduras antiguas, invocaciones, detalles tácticos y vegetación |
| `--dawn-cream` | `#F3D7BF` | **Claro Alto (Valor 4)** | **Héroe**, hueso/marfil de jefes, brillos especulares, proyectiles aliados, gemas de XP, emblemas directos |
| `--dawn-crimson` | `#F2506E` | **Acento Saturado (Valor 5)** | **Ojos de monstruos**, núcleos débiles, ataques peligrosos, fuego/sangre, sinergias y **Pactos Malditos** |

### 2.2 Presupuesto de Color por Jerarquía (Lectura Instantánea en Combate)
Para que el juego sea **visualmente balanceado** y el jugador distinga en milisegundos quién es él, qué es horda y qué es un Jefe:

| Entidad | `#252130` (Void) | `#2B3346` (Slate) | `#57705D` (Sage) | `#F3D7BF` (Cream) | `#F2506E` (Crimson) | Regla Clave de Lectura |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Héroe (Jugador)** | 20% (contorno/capa) | 15% (botas/sombras) | 0–10% | **50–55%** (rostro, sombrero/capa iluminada, arma) | 5–10% (bufanda o detalle firma) | **Es el punto más luminoso del centro de pantalla.** Nunca debe camuflarse con la horda |
| **Enemigos Comunes** | 30–40% (contorno + cuerpo) | 30–35% | 20–25% (forma/volumen) | **0–5% máx.** (solo 1–2 píxeles de colmillo/brillo) | 5–10% (**ojos brillantes** o núcleo) | Cuerpo oscuro + ojos `#F2506E` visibles incluso en la penumbra |
| **Tiradores (Ojo/Cultista/Lancero)** | 30% | 25% | 20% | 5–10% (báculo/iris) | **15–20%** (orbe/marca de amenaza) | Mayor presencia de `#F2506E` que los cuerpo-a-cuerpo para priorizarlos rápido |
| **Sub-Jefes de Reliquia** | 25% | 20% | 20% | **20–25%** (corona/cristal) | 15% (destellos) | Corona o relicario `#F3D7BF` inconfundible en medio de la horda |
| **Jefes de Acto** | 25% | 20% | 15–20% | **20–25%** (cráneo, cuernos, ornamentos óseos) | **15–20%** (núcleo, ojos múltiples, grietas) | Máximo contraste dual `#F3D7BF` + `#F2506E` sobre masa oscura `#252130` |
| **Emblemas de Cartas (UI)** | 25–30% (contorno/profundidad) | 15–20% | 15–25% (según tipo) | 25–35% (silueta principal) | 10–30% (según si es Normal o Pacto Maldito) | Fondo transparente; el icono debe brillar sobre tarjetas `#252130` y `#2B3346` |

### 2.3 Transparencia Binaria Obligatoria
- Cada píxel del sprite final tiene **alfa `0` (transparente)** o **alfa `255` (opaco)**.
- **Prohibidos** halos semitransparentes (`alpha 1..254`), resplandores borrosos (*outer glow*) o sombras proyectadas en el PNG. Las sombras de piso y halos de luz los dibuja `CanvasRenderer` de forma uniforme en tiempo real.

---

## 3. Densidad de Píxeles (Texel Density) y Resoluciones Canónicas

### 3.1 Ley de Texel Único (Cero Mixels)
Todos los sprites in-game del Canvas se diseñan en su grilla lógica y se renderizan con un **factor de escala entero idéntico: `2×`** (`1 píxel lógico = 2×2 píxeles de Canvas`, con `ctx.imageSmoothingEnabled = false`).
- **Nunca** escalar un monstruo pequeño `2.7×` ni achicar un jefe `0.65×`. Si una criatura debe verse más grande en el juego, **su grilla lógica tiene más píxeles** (ej. Bruto `32×32` vs Sombra `20×20`), manteniendo el mismo tamaño visual de cada píxel.

### 3.2 Tabla de Resoluciones Canónicas y Correspondencia con Hitboxes
El sprite visual debe ser ligeramente mayor que la hitbox de daño del jugador (`~115–125%`, justicia de combate según `docs/GAME_BALANCE_GUIDE.md` §2.2) y estar centrado en su pivote lógico:

| Categoría | Entidades de ASCII SURVIVOR | Grilla Lógica (px) | Tamaño en Pantalla (`2×`) | Radio Hitbox (`wave-spawner.ts`) | Frames Base |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Íconos UI** | HUD, pausa, botones (`<app-dawn-icon>`) | `16×16` SVG | `11–18 px` | N/A | 1 (SVG) |
| **Pickups / Gemas** | Cristales XP, Super-Gema, Cofre de Jefe | `12×12` / `20×20` | `24×24` / `40×40` | `8–16 px` | 1–2 |
| **Héroe** | Cazador Nocturno (protagonista único) | **`24×24`** | `48×48` | `r = 11` (visual justo) | **2** (idle / paso) |
| **Armas (en mano)** | Revólver, Escopeta, Ballesta, Subfusiles | **`16×10`** (o `16×12`) | `32×20` | N/A (rotación 360°) | 1 (+ flash disparo) |
| **Horda Pequeña** | Sombra (`shadow`), Ojo Errante (`eyebat`), Acechador | **`20×20`** a **`24×24`** | `40×40` – `48×48` | `r = 14` | **2** (ciclo ágil) |
| **Enemigo Medio** | Cultista (`cultist`), Espectro Volátil, Acólito, Lancero | **`24×24`** a **`28×28`** | `48×48` – `56×56` | `r = 17` | **2** |
| **Pesado / Sub-Jefe** | Bruto (`brute`), Bastión, Portador Carmesí, Relicario | **`32×32`** a **`36×36`** | `64×64` – `72×72` | `r = 22` | **2** |
| **Jefes de Acto** | Vigía Abisal, Coloso de Espinas, Tejedora, Heraldo | **`48×48`** a **`64×64`** | `96×96` – `128×128` | `r = 30–34` | **2–3** (idle / ataque) |
| **Emblemas de Cartas** | 4 Armas, 10 Ramas, 12 Sinergias, 14 Tomos/Pactos | **`32×32`** | `32–48 px` CSS (`pixelated`) | N/A | 1 |

---

## 4. Reglas de Anatomía Pixel-Art Profesional (Anti-Amateur)

### 4.1 Perspectiva y Orientación Fija
- **Cámara:** Top-Down 3/4 (~35° de inclinación, estándar clásico de *20 Minutes Till Dawn* / *Nuclear Throne* / *Enter the Gungeon*). Se ve la parte superior de la cabeza/hombros y el frente del cuerpo/rostro.
- **Dirección canónica:** todos los sprites de personajes, monstruos y armas miran hacia la **derecha (`+X`)** por defecto. Para mirar a la izquierda el motor aplica espejo horizontal (`scale(-1, 1)`).
- **Anclaje y margen:** centrar el volumen principal en el lienzo dejando **al menos `1 px` de margen transparente** en los 4 bordes para evitar cortes en el contorno.

### 4.2 Iluminación y Sombreado (Prohibido *Pillow Shading*)
- **Dirección de luz única:** luz cálida desde **arriba-izquierda (Noroeste)**; las sombras caen hacia **abajo-derecha (Sureste)**.
- **Bloques de color limpios (*Cluster Shading*):** usar 2 a 3 tonos por superficie (claro → medio → sombra) formando bloques sólidos y legibles.
- **Dithering restringido:** **cero dithering** en sprites `≤ 24×24` (se vuelve ruido en movimiento). Solo se permite dithering ajedrezado sutil (`≤ 10%` de superficie) en **Jefes (`48–64 px`)** o **emblemas de carta (`32×32`)** si realmente suaviza una transición entre `#2B3346` y `#57705D`.

### 4.3 Contornos, Silueta y Limpieza Geométrica
- **Contorno exterior:** `1 px` continuo en `#252130` alrededor de toda la silueta (evita que los cuerpos `#2B3346` se fundan con el suelo `#2B3346`).
- **Sin líneas internas negras excesivas:** dentro del sprite usar `#2B3346` o `#57705D` para separar planos (no encerrar cada dedo o pliegue con líneas negras de `1 px`).
- **Sin *jaggies* ni *orphans*:** eliminar escalones irregulares en curvas (progresiones limpias `3-2-1`) y borrar píxeles aislados sueltos de `1×1` que no cumplan función (excepto destellos de ojos `#F2506E` o pupilas `#F3D7BF`).
- **Prueba de la Silueta (1 segundo):** al rellenar el sprite con un solo color plano, su forma exterior debe identificarlo sin ambigüedad frente al resto del bestiario:
  - *Sombra:* silueta encorvada, garras delanteras, joroba baja.
  - *Ojo Errante:* esfera central flotante + alas membranosas abiertas en "V".
  - *Cultista:* capucha puntiaguda triangular alta + túnica larga + báculo lateral.
  - *Bruto:* hombros anchos cuadrados, cabeza hundida, torso macizo triangular invertido.
  - *Vigía Abisal (Jefe 1):* ojo colosal con corona de tentáculos y halo flotante.
  - *Coloso de Espinas (Jefe 2):* mole acorazada con púas dorsales asimétricas.
  - *La Tejedora del Eclipse (Jefe 3):* figura espectral alargada con 4 brazos/hilos y velo partido.
  - *Heraldo de la Noche Eterna (Jefe 4):* silueta alada regia con astas de eclipse y lanza/guadaña.

### 4.4 Animación Consistente (Híbrido Pixel + Procedural)
Para evitar que la IA deforme a los personajes entre 8–12 frames:
- Cada criatura usa **solo 2 frames base** (`frame_0` pose neutra, `frame_1` paso/aleteo/pulso sutil de 1–2 píxeles) con exactamente la misma cabeza, ojos y contorno superior.
- El resto del *game feel* lo agrega `CanvasRenderer`: balanceo rítmico (`sin`), leve *squash & stretch* en embestidas, inclinación por velocidad, flash de impacto `#F3D7BF` y tinte de quemadura/escarcha dentro de la paleta.

### 4.5 Estándar Híbrido de Animaciones (Nano Banana vs. Código Procedural)
Para mantener coherencia visual en todos los efectos del juego, todo VFX sigue esta regla fija de 2 capas:

| Tipo de Efecto | Fuente Obligatoria | Ejemplos en ASCII SURVIVOR |
| :--- | :--- | :--- |
| **Geométrico / Matemático** (simetría, órbitas, arcos, luz, UI) | **Código procedural** (`CanvasRenderer`) | *Vórtice Lunar* (agujero negro, disco inclinado y órbitas), arcos eléctricos, halos, ondas expansivas y puntero móvil |
| **Orgánico / Ilustrativo** (siluetas vivas, fuego, raíces, ceniza, humo) | **Sprites Nano Banana `1:1`** (cuantizados a 5 colores, alfa binario) | *Ishamel*, bala-dragón, **camino de fuego y apagado completo** (`vivo → llama media → fueguitos → grietas → ceniza/humo`), **Raíces del Pantano** (`brote → plena → marchita + atadura`), enemigos y jefes |

**4 Reglas Obligatorias de Consistencia:**
1. **Ciclo completo en sprites:** si un efecto orgánico nace con sprite Nano Banana, **todas sus etapas** (entrada, pleno, transición y apagado final) deben usar sprites — **prohibido** rellenar etapas con rectángulos `fillRect` (los `fillRect` solo se permiten como fallback en tests sin DOM de `<canvas>`).
2. **Separación de capas:** el sprite aporta la silueta orgánica; el código aporta el movimiento/energía (espejo alterno, secuencia temporal, chispas `1–2 px`, opacidad suave y deriva).
3. **Texel y FPS uniformes:** escala entera `1×` o `2×` sin mixels (`imageSmoothingEnabled = false`); `8–12 FPS` en fuego/raíces/humo y `14–16 FPS` en aleteos rápidos.
4. **Cero desborde de paleta por familia:** cuando una lámina tiene naturaleza (verde `#57705D`) y fuego (carmesí `#F2506E`), prohibir píxeles cruzados residuales de compresión JPEG (`R` en raíces / `G` en fuego).

---

## 5. Reglas de Operación para Nano Banana (Ingeniería de Prompts)

Nano Banana NO entiende automáticamente tus reglas si le pedís "haceme un monstruo en pixel art". Para resultados de nivel estudio **sin azar**, seguí siempre este protocolo:

### 5.1 Regla de Oro: Lámina Maestra Ancla (*Golden Reference*)
1. **Nunca generar el juego completo de golpe.** Primero se genera y aprueba una **Lámina Piloto Maestra** (`pilot_reference.png`) con:
   - El **Héroe (`24×24`)**,
   - **2 enemigos base** (*Sombra* + *Ojo Errante*),
   - **1 Jefe** (*El Vigía Abisal*),
   - **2 emblemas de carta** (*Revólver del Errante* + *Pacto de Cristal*).
2. Una vez aprobada esa lámina, **toda llamada posterior a Nano Banana debe recibir esa imagen aprobada como referencia visual** exigiendo *"match the exact pixel density, outline thickness, dark gothic aesthetic, and strict 5-color palette of the reference sheet"*.

### 5.2 Regla de Agrupación (Individual vs. Grilla Temática)
- **Generar en grilla uniforme (`2×2` o `3×2`, celdas amplias con mucho margen plano entre sí):**
  - Las **4 Armas** juntas en una grilla `2×2` (garantiza misma escala y estilo de sombreado).
  - Los **10 Emblemas de Rama** en 2 grillas `3×2` (con la primera grilla como referencia de la segunda).
  - Los **6 Pactos Malditos** juntos en una grilla `3×2`.
  - Los **4 Tomos Directos** y **4 Tomos Tácticos** en sendas grillas `2×2`.
  - Los **Enemigos Comunes** por pareja o cuarteto de escala similar.
- **Generar de forma individual (1 sujeto centrado, formato `1:1`):**
  - El **Héroe** (pose 1 y pose 2 usando pose 1 como referencia directa de edición).
  - Cada uno de los **4 Jefes de Acto** (necesitan máximo detalle controlado y presencia única).

### 5.3 Fondo Chroma Obligatorio (Por Qué NUNCA Usar Fondo `#252130` al Generar)
- Como nuestros sprites tienen **contorno exterior en `#252130`**, si generás sobre fondo `#252130` el recorte automático se come el contorno.
- **Regla estricta:** pedir siempre en el prompt un **fondo 100% sólido y plano en Magenta Puro `#FF00FF`** (un color completamente ausente de nuestra paleta) sin sombras en el suelo ni viñetas. En el post-proceso (§6), el script borra todo el `#FF00FF` mediante *flood-fill* desde los bordes exteriores y limpia halos antes de cuantizar a los 5 colores exactos.

### 5.4 Bloque Base Obligatorio de Prompt (Copiar y Adaptar)

#### A. Bloque Técnico Compartido (incluir en TODOS los briefs a Nano Banana)
```text
STYLE & TECHNICAL CONSTRAINTS (STRICT):
- Authentic low-resolution indie pixel art inspired by "20 Minutes Till Dawn" (gothic lovecraftian dark fantasy).
- Crisp blocky pixel clusters with uniform pixel grid size (NO mixels, NO smooth gradients, NO anti-aliasing, NO blur, NO glow, NO bloom, NO 3D render, NO painterly brushstrokes).
- Strict 5-color palette ONLY:
  1. Deep Night Void #252130 (clean 1px outer outline and deepest shadows)
  2. Dark Slate #2B3346 (dark midtones and clothing/shells)
  3. Muted Forest Sage #57705D (organic midtones and accents)
  4. Warm Bone Cream #F3D7BF (highlights, hero cloak/weapons, ivory ornaments)
  5. Crimson Red #F2506E (glowing eyes, dangerous cores, cursed accents)
- Consistent top-left key lighting (NO pillow shading).
- Isolated centered subject(s) on a completely flat, solid pure magenta background (#FF00FF) with ZERO floor shadow, ZERO ground tiles, ZERO frame borders, and ZERO text, letters, or numbers.
```

#### B. Plantilla — Héroe (`24×24`)
```text
Create a single top-down 3/4 view (~35 degree angle) low-res pixel art game sprite (designed for a 24x24 pixel grid) of a nocturnal gothic hunter hero facing right.
- Design: wide-brimmed dark nocturnal hat (#252130 / #2B3346 with #F3D7BF rim highlight), billowing pale warm-cream cloak (#F3D7BF), small crimson scarf accent (#F2506E), compact readable chibi-gothic proportions matching "20 Minutes Till Dawn".
- Leave hands clean/neutral (weapon is rendered separately in-game).
- Strong unmistakable bright silhouette (#F3D7BF dominant) with crisp 1px #252130 outline.
[INSERTAR BLOQUE TÉCNICO COMPARTIDO]
```

#### C. Plantilla — Monstruo Común (`20×20` a `32×32`)
```text
Create a single top-down 3/4 view (~35 degree angle) low-res pixel art enemy sprite (designed for a <GRID> pixel grid) facing right: <NOMBRE Y SILUETA EXACTA DEL ENEMIGO>.
- Color balance: dark shadowy body using #252130, #2B3346, and #57705D; piercing bright crimson #F2506E eyes/core; minimal #F3D7BF (less than 5%, only tiny fangs or bone edge) so the hero remains brighter.
- Simple iconic silhouette instantly readable in dark swarm combat, crisp 1px #252130 outline.
[INSERTAR BLOQUE TÉCNICO COMPARTIDO]
```

#### D. Plantilla — Jefe de Acto (`48×48` a `64×64`)
```text
Create a single top-down 3/4 view (~35 degree angle) low-res pixel art boss sprite (designed for a 56x56 pixel grid) facing right: <NOMBRE Y DESCRIPCIÓN DE SILUETA DEL JEFE>.
- Menacing lovecraftian boss hierarchy: massive #252130/#2B3346 armored or eldritch silhouette, striking #F3D7BF bone/ivory horns or crown motifs (20-25%), and glowing #F2506E eyes, runes, or core fissures (15-20%).
- Clean pixel clusters, zero messy noise, crisp 1px #252130 outer outline.
[INSERTAR BLOQUE TÉCNICO COMPARTIDO]
```

#### E. Plantilla — Grilla de Emblemas de Cartas (`32×32` por ícono)
```text
Create a clean 2x2 (or 3x2) evenly spaced sprite sheet grid of low-res pixel art RPG upgrade card emblems (each icon designed for a 32x32 pixel grid, generously spaced apart with empty #FF00FF margin between icons, NO grid lines or boxes):
- Top-left: <EMBLEMA 1>
- Top-right: <EMBLEMA 2>
- Bottom-left: <EMBLEMA 3>
- Bottom-right: <EMBLEMA 4>
- All emblems share identical pixel scale, 1px #252130 dark outline, bold centered silhouette, top-left lighting, and strict 5-color palette (#252130, #2B3346, #57705D, #F3D7BF, #F2506E).
- For Cursed Pacts emphasize #F2506E crimson + #F3D7BF bone fractures; for Tactical Tomes emphasize #57705D sage + #F3D7BF; for Direct Weapons/Tomes emphasize #F3D7BF ivory/steel + #F2506E accents.
[INSERTAR BLOQUE TÉCNICO COMPARTIDO]
```

### 5.5 Lista Negra de Prompts (Siempre Prohibido)
Nunca incluir ni aceptar resultados con:
- Texto, números, etiquetas, marcos dibujados, cajas de inventario o líneas divisoras de grilla.
- Efectos de luz suaves (*neon glow*, *lens flare*, *particles*, *smoke gradients*, *drop shadow*).
- Fondos escénicos, pisos de piedra, pasto o viñetas oscuras.
- Estilos realistas, HD-2D con blur, anime con degradados o isométrico rotado 45°.

---

## 6. Pipeline Obligatorio de Post-Proceso (De PNG Crudo al Sprite Final)

**Regla estricta:** ninguna imagen generada directamente por Nano Banana se coloca cruda en `frontend/public/assets/`. Todo activo pasa obligatoriamente por un script determinista de normalización (`scripts/process-pixel-art.mjs` en la fase de producción):

1. **Separación de celdas (si es lámina):** localizar componentes conectados sobre el fondo `#FF00FF` y recortar cada sprite con su bounding box cuadrado centrado.
2. **Remoción quirúrgica de fondo:** aplicar *flood-fill* desde los 4 bordes para convertir `#FF00FF` (y su tolerancia de borde magenta contaminado por antialiasing de IA) en **alfa `0`**, dejando intacto el interior.
3. **Remuestreo a la Grilla Canónica:** reducir exactamente al tamaño objetivo (`20×20`, `24×24`, `32×32`, `48×48` o `56×56`) usando **muestreo de bloque mayoritario / nearest-neighbor** (jamás `bilinear` ni `bicubic`), preservando `1 px` de margen libre en los bordes.
4. **Cuantización Estricta a los 5 Colores:** mapear cada píxel opaco (`alpha >= 128 → 255`, `< 128 → 0`) al color perceptual más cercano dentro de `[#252130, #2B3346, #57705D, #F3D7BF, #F2506E]` (protegiendo el canal `#F2506E` para que ojos/núcleos rojos no se apaguen a gris pizarra).
5. **Limpieza Pixel-Art Automática:**
   - Eliminar píxeles huérfanos aislados flotando fuera del cuerpo principal.
   - Asegurar que la envoltura exterior del sprite tenga contorno limpio en `#252130`.
   - Emitir reporte de auditoría automático: dimensiones exactas, conteo de colores únicos (`≤ 5 + transparente`), porcentaje de cada color y validación de alfa binario.
6. **Empaquetado en Sprite Sheets + Atlas JSON:**
   - `frontend/public/assets/sprites/entities-sheet.png` + `entities-atlas.json` (Héroe, armas, enemigos, jefes, pickups — presupuesto `< 40 KB`).
   - `frontend/public/assets/sprites/cards-sheet.png` + `cards-atlas.json` (emblemas `32×32` de armas, ramas, sinergias y tomos — presupuesto `< 35 KB`).
   - En CSS de cartas usar siempre `image-rendering: pixelated; image-rendering: crisp-edges;`.
   - En `CanvasRenderer` cargar las texturas en `DawnRenderCache` con `ctx.imageSmoothingEnabled = false` y mantener el render geométrico actual como **fallback instantáneo** mientras cargan (o en tests sin DOM de imágenes).

---

## 7. Arquitectura Visual de Cartas (Diseño Híbrido CSS + Pixel Art)

Para que las cartas funcionen impecablemente en escritorio, móvil vertical, móvil horizontal (3 o 4 columnas) y en el Códice **sin deformarse**:

- **El cuerpo/marco de la carta SIEMPRE es CSS/SVG ligero**, nunca una imagen de tarjeta completa.
- **El arte generado por Nano Banana entra como el Emblema `32×32`** dentro de un zócalo cuadrado (`40×40` o `44×44 px`, fondo `#252130`, borde `2 px` según rareza, `image-rendering: pixelated`).

### Jerarquía Visual por Tipo de Carta
| Tipo de Carta | Borde y Esquinas | Zócalo del Emblema | Identidad Visual |
| :--- | :--- | :--- | :--- |
| **Mejora Estándar (T1 / T2 / T3)** | `2px solid` `#F3D7BF` o `#57705D` | Fondo `#252130`, marco `1.5px` | Emblema de su rama (`32×32`) + tag + descripción clara |
| **Mejora de Intercambio** *(Pacto de Cristal / Sobremarcha)* | `2px solid` `#F2506E` | Marco `#F2506E` | Emblema + filas `arrow_up` (`#F3D7BF`) y `arrow_down` (`#F2506E`) |
| **Tomo Directo de Jefe** | `2px solid` `#F3D7BF` + esquinas pixel | Marco `#F3D7BF` | Badge `soul` + emblema exclusivo del Tomo |
| **Tomo Táctico de Jefe** | `2px solid` `#57705D` + esquinas pixel | Marco `#57705D` | Badge `tactical` + emblema exclusivo del Tomo |
| **Pacto Maldito de Jefe** | `2px solid` `#F2506E` + tinte `rgba(242,80,110,0.08)` | Marco `#F2506E` con brillo sutil | Badge `skull` + emblema maldito + ventaja/castigo bien separados |

---

## 8. Plan de Producción Ordenado (Sin Improvisación)

| Fase | Entregables Exactos | Cantidad de Sprites | Objetivo |
| :--- | :--- | :---: | :--- |
| **Fase 0 — Piloto (*Golden Reference*)** | Héroe (`24×24`), Sombra (`20×20`), Ojo Errante (`22×22`), Vigía Abisal (`56×56`), Emblema Revólver (`32×32`), Emblema Pacto de Cristal (`32×32`) | 6 activos | Validar estilo, escala, cuantización y aprobar la referencia maestra antes de producir en volumen |
| **Fase 1 — Arena Jugable Actual** | Héroe (2 frames), 4 Armas en mano (`16×10`), 4 Enemigos actuales (`shadow`, `eyebat`, `cultist`, `brute`, 2 frames c/u), Jefe base (2 frames), Cofre y Super-Gema | ~18 frames | Reemplazar todos los sprites geométricos actuales de la arena por pixel art real a 60–120 FPS |
| **Fase 2 — Emblemas de Cartas y Armas** | 4 Emblemas de Arma, 10 Emblemas de Rama, 14 Emblemas de Tomos y Pactos de Jefe (`32×32`) | 28 emblemas | Dar identidad visual inolvidable a Home, Level-Up, Cofre de Jefe y Códice |
| **Fase 3 — Expansión Bestiario y 4 Jefes** | 4 Jefes Únicos de Acto (`48–64px`), 2 Sub-Jefes de Reliquia (`34px`) y 5 Enemigos nuevos de Actos II–IV | ~22 frames | Acompañar la expansión del bestiario de `docs/GAME_BALANCE_GUIDE.md` §5–§7 |

---

## 9. Checklist Obligatoria de Control de Calidad (QA Artístico)

Ningún activo generado con Nano Banana puede pasar a `frontend/public/assets/` sin cumplir **los 10 puntos**:

- [ ] **Paleta pura (`≤ 5` colores):** el auditor confirma que el 100% de los píxeles opacos pertenecen exactamente a `#252130`, `#2B3346`, `#57705D`, `#F3D7BF`, `#F2506E`.
- [ ] **Alfa binario:** `0` píxeles semitransparentes (`alpha` solo `0` o `255`), sin halos magenta ni sombras de piso.
- [ ] **Cero mixels:** grilla lógica exacta según §3.2 (`20×20`, `24×24`, `32×32`, `48–64px`) y todos los píxeles alineados a la grilla `1:1`.
- [ ] **Consistencia con la Referencia Maestra:** mismo grosor de contorno (`1 px` `#252130`), misma perspectiva Top-Down 3/4 y luz Noroeste (sin *pillow shading*).
- [ ] **Prueba de Silueta a `1×`:** reconocible en `< 1 segundo` tanto en tamaño real como en silueta plana.
- [ ] **Prueba de Fondo Dual:** se lee nítido sobre el suelo `#2B3346`, sobre paneles `#252130` y dentro de la penumbra nocturna.
- [ ] **Jerarquía de Contraste Respetada:** el Héroe destaca más que cualquier enemigo común; los ojos/amenazas `#F2506E` se distinguen de inmediato; los Jefes imponen presencia.
- [ ] **Cero texto o basura visual:** sin letras, números, marcos dibujados, píxeles huérfanos ni artefactos de compresión.
- [ ] **Centrado y Hitbox Coherente:** sujeto centrado en su grilla con margen mínimo de `1 px` y proporción coherente con su radio de colisión.
- [ ] **Presupuesto de Peso y Rendimiento:** integrado en Sprite Sheet (`< 40 KB` entidades / `< 35 KB` cartas), renderizado con `imageSmoothingEnabled = false` / `image-rendering: pixelated` sin bajar de 60 FPS.

---

## 10. Protocolo Rápido para Generar Enemigos Nuevos (Brief Directo)

Reglas prácticas (derivadas de la iteración del *Sabueso del Eclipse*) para asegurar que todo enemigo nuevo iguale la calidad de `frontend/public/assets/sprites/dawn-entities.png`:

1. **Leer primero esta guía y `dawn-entities.png`:** antes de armar el prompt para Nano Banana (`image-generator`), inspeccionar ambos archivos.
2. **Estilo ancla *chunky* (baja resolución real):** exigir contorno grueso y continuo en `#252130` y rellenos planos en `#2B3346` / `#57705D`, **NO** arte detallado/realista tipo *Castlevania* (si se generan trazos finos y luego se achica `368×209 → 40×24`, se empastan patas, orejas y hocico).
3. **Resolución nativa objetivo (escala entera `2×`, cero mixels):**
   - Horda pequeña (`shadow`, `eyebat`, `hound`): **`20×20` a `32×24`**
   - Medio (`cultist`, Espectro, Lancero): **`24×24` a `28×28`**
   - Pesado (`brute`, Bastión): **`32×32` a `36×36`**
   - Jefes (`boss`): **`48×48` a `64×64`** *(1 Jefe individual por llamada, formato `1:1`)*
4. **Solo 2–3 frames coherentes por enemigo:** misma cabeza, orejas, torso y altura en todos los frames; únicamente cambian patas/alas/boca y el arco crema/carmesí en el frame de ataque (como `shadow_0 / shadow_1 / shadow_atk` en `dawn-entities.png`). **Nunca** mezclar poses con anatomía distinta porque al animar parece que la criatura muta.
5. **Paleta estricta de 5 colores sobre fondo plano puro `#FF00FF`** (sin sombras ni degradados): `#252130` (contorno `1 px` + patas traseras), `#2B3346` (cuerpo), `#57705D` (luces Noroeste), `#F3D7BF` (**`0–5%` máx.** en comunes; `20–25%` en Jefes) y `#F2506E` (ojos/boca/peligro emisivo sobre el velo `0.86`).
6. **Prohibido improvisar criaturas con código:** si Nano Banana devuelve **`HTTP 429`** o falla, **frenar y avisar de inmediato** al usuario; no sustituir enemigos orgánicos con figuras dibujadas por código (`ellipse()` / `line()` / `fillRect`).
7. **Validar visualmente antes de commitear:** mostrar el sprite extraído y la animación en vivo antes de subir cambios a `dev`.
8. **Extracción y QA:** extraer píxeles `1:1` con alfa binario (`0`/`255`), `imageSmoothingEnabled = false`, orientación base mirando a la derecha (`+X`), sin píxeles huérfanos, verificando jerarquía de colores (`< 5%` crema en comunes) y auditándolo sobre fondo oscuro `#252130`.
