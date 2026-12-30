# Guía Maestra de Retratos de Personajes (Selector) — ASCII SURVIVOR

> **Propósito:** Definir reglas exactas, medibles y reutilizables para crear los **retratos busto** del selector de personajes (`.showcase-stele-frame`) para los 3 héroes actuales y los futuros 20 héroes de [CATALOGO_REFERENCIAS_Y_EXPANSION.txt](CATALOGO_REFERENCIAS_Y_EXPANSION.txt).  
> Esta guía complementa a [PIXEL_ART_STYLE_GUIDE.md](PIXEL_ART_STYLE_GUIDE.md): **los sprites de arena y los retratos de selector NO siguen las mismas reglas de contorno ni de proporción.**

---

## 1. Hallazgos del Análisis Forense de las 13 Referencias (*20 Minutes Till Dawn*)

Se analizaron píxel por píxel los 13 PNG guardados en [docs/references/20mtd-characters/](references/20mtd-characters/README.md):

| Métrica | Valor Real Medido (13 referencias) | Implicancia para ASCII SURVIVOR |
| :--- | :--- | :--- |
| **Tamaño nativo** | **`100×116 px`** (10 de 13; rango `100×109`–`100×123`) | Formato vertical **~`0.86 : 1`** (hombros hacia arriba) |
| **Área opaca** | **`41.4%` – `62.0%`** *(pico `75.7%` con pelo largo)* | El busto debe flotar con **margen limpio** dentro de la estela |
| **Contorno exterior** | **SIN contorno negro continuo (*lineless*)** | **Diferencia crítica vs sprites in-game:** prohibido rodear todo el busto con borde negro `1px` estilo sticker |
| **Tonos originales** | `#272030`, `#293448`, `#58705F`, `#F5D6C1`, `#FD5161` (+ `#848B7D` y `#3D5555` intermedios) | Nuestra versión **cuantiza estrictamente a los 5 colores oficiales** (sin colores intermedios) |
| **Promedio global de paleta** | `V 16.6%` · `S 20.7%` · `G 26.9%` · `C 20.8%` · `R 15.0%` | El color dominante cambia según el **arquetipo visual** (§3) |
| **Color de piel** | **Siempre `#57705D` (sage)** con sombra angular dura `#2B3346` | **`#F3D7BF` NO es piel base:** solo brillos puntuales (`0.2%–2%`) o luz dramática lateral/inferior |

> [!IMPORTANT]
> **Por qué se ven tan profesionales:**
> 1. **Sin contorno exterior (*lineless cel-shading*)**: la silueta del sombrero, capucha o cabello corta limpio contra el fondo `#252130`. El color `#252130` se reserva para **sombras internas** (flequillo, cuello, pliegues, pestañas y ropa oscura).
> 2. **Bloques grandes y angulares**: mechones amplios en formas sólidas, cero degradados suaves, cero *hatching* ruidoso.
> 3. **Banda de sombra dura en el rostro**: el flequillo, sombrero o capucha siempre proyecta una franja recta/diagonal firme sobre los ojos o la mitad de la cara.
> 4. **Micro-brillos quirúrgicos en `#F3D7BF`**: 1–3 píxeles puntuales en ojos, puente de la nariz, labio o clavícula bastan para dar vida inmediata.

---

## 2. Reglas Estrictas de Paleta (5 Colores Exactos — Cero Excepciones)

Todos los retratos finales en `frontend/public/characters/<personaje>/portrait/` deben contener **únicamente** estos 5 colores hex + alfa binario (`0` o `255`):

| Token | Hex | Rol Obligatorio en Retratos | Qué NO hacer |
| :--- | :---: | :--- | :--- |
| `Void` | `#252130` | Sombras profundas internas, pestañas, cavidad bajo capucha/cuello, ropa negra, corte de mechones | **No** trazar un contorno negro grueso alrededor de todo el busto |
| `Slate` | `#2B3346` | Sombra angular dura sobre piel, cabello oscuro, sombreros/sacos militares, parte sombreada del rostro | **No** usar para degradados suaves ni mezclar con gris |
| `Sage` | `#57705D` | **Piel neutra**, medio-tonos de ropa táctica, chalecos, reflejos fríos en pelo claro/oscuro | **No** reemplazar por tonos durazno, beige ni verde neón |
| `Cream` | `#F3D7BF` | Cabello claro, capas/velos luminosos, charreteras, cuellos, halo, **micro-brillos** (ojos/nariz/labios) y luz de borde dramática | **No** pintar toda la piel plana en crema |
| `Crimson` | `#F2506E` | Cabello pelirrojo, bufandas, cintas, rosas, gemas, sellos, reflejos de ojos y foco de identidad | **No** llenar toda la silueta de rojo ni usar halos borrosos (*bloom*) |

---

## 3. Presupuestos de Color por Arquetipo de Héroe

Usar estos rangos (medidos directamente sobre las 13 referencias) al diseñar cada personaje nuevo de los 20 planeados:

| Arquetipo | Referencias | `Void` (`#252130`) | `Slate` (`#2B3346`) | `Sage` (`#57705D`) | `Cream` (`#F3D7BF`) | `Crimson` (`#F2506E`) | Héroes Aplicables |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **A. Cabello Claro / Crema** | `01`, `02`, `05`, `09`, `10` | `8–17%` | `3–12%` | `25–47%` | **`32–43%`** | `4–25%` *(en accesorio)* | Bufanda carmesí, luna en frente, trenzas |
| **B. Cabello Carmesí** | `03`, `07`, `12` | `9–18%` | `11–23%` | `31–34%` | **`0.2–4%`** *(solo brillos/adornos)* | **`25–48%`** | **Ishamel**, piromantes, brujas rojas |
| **C. Cabello Oscuro / Traje / Capucha** | `04`, `06`, `08`, `13` | `9–45%` | **`31–52%`** | `5–36%` | `0.4–20%` | `1–17%` *(acento firma)* | **Mago Errante** (sombrero oscuro), **Véspera** |
| **D. Velo / Capucha Luminosa** | `11` | `12–16%` | `2–8%` | `18–24%` | **`48–56%`** | `10–16%` | **Aurel** (ángel velado) |

---

## 4. Geometría, Resolución Canónica y Encuadre

| Tipo de Retrato | Resolución Final PNG | Aspecto | Escala en Estela (`showcase-stele-frame`) | Encuadre |
| :--- | :---: | :---: | :---: | :--- |
| **Héroe individual** (`mage`, `ishamel`, etc.) | **`128 × 148 px`** | `0.86 : 1` | `height: ~240–270 px` (`image-rendering: pixelated; crisp-edges`) | Busto de hombros/clavícula hacia arriba, 3/4 mirando ligeramente hacia la **izquierda** (hacia la tablilla de selección). Base cortada en curva suave de hombros (nunca rectángulo plano). |
| **Dúo** (`eclipse` — Aurel & Véspera) | **`192 × 148 px`** | `1.30 : 1` | `width: ~260–290 px` (`image-rendering: pixelated; crisp-edges`) | Ambos bustos a igual altura de hombros, ligeramente vueltos hacia el centro, silueta equilibrada (Véspera izq., Aurel der.). |

**Reglas de composición:**
- Margen transparente libre de **`≥ 4 px`** en los 4 bordes (evita que sombrero, puntas de pelo, cuernos o halo se corten).
- Fondo transparente real (`alpha = 0`) para que el halo radial `#F2506E` y la señal lenta de `.showcase-stele-frame` iluminen al personaje por detrás.
- **Dirección de luz única:** Noroeste (arriba-izquierda) o luz dramática inferior según el personaje; **cero *pillow shading***.

---

## 5. Ingeniería de Prompts (Nano Banana o Generador Externo)

> [!TIP]
> Todo prompt para retrato debe ser **100% autocontenido** (el generador externo NO conoce *ASCII SURVIVOR*) e incluir siempre: fondo **#FF00FF** plano puro, estilo **lineless flat cel-shading**, prohibición explícita de contorno exterior negro, degradados, texto y *glow*.

### 5.1 Bloque Técnico Compartido (Obligatorio en TODOS los retratos)
```text
STYLE & TECHNICAL CONSTRAINTS (STRICT):
- Minimalist dark gothic indie-game character bust portrait inspired by "20 Minutes Till Dawn" character select portraits (clean vector-like low-resolution cel-shading, rendered with crisp hard pixel edges).
- LINELESS OUTER SILHOUETTE: NO thick black outline wrapping the outside of the character; outer hair, hat, cloak, and shoulders cut directly and sharply against the flat background. Use #252130 ONLY for interior shadow shapes, bangs/hat cast shadows, collar recesses, eyelashes, and deep fabric folds.
- Hard-edged flat color blocks ONLY: NO smooth gradients, NO soft airbrush shading, NO painterly strokes, NO anti-aliasing blur, NO outer glow, NO bloom, NO halftones, NO text, NO frame, NO circle.
- STRICT 5-COLOR PALETTE ONLY (zero extra hues, zero grey, zero peach, zero white):
  1. #252130 (deep void purple-black: deepest interior shadows, eyelashes, dark undercuts)
  2. #2B3346 (dark slate blue-grey: angular hard shadows on skin, hats, tailored dark coats/armor)
  3. #57705D (muted sage green: neutral skin tone base, muted midtones, vests)
  4. #F3D7BF (warm bone cream: light hair, cream cloaks/veils, epaulets, tiny crisp specular dots in eyes/nose/lips)
  5. #F2506E (vivid crimson pink-red: signature hair/scarf/ribbon/gem/eye accent)
- Skin MUST be muted sage green (#57705D) with a sharp angular slate shadow (#2B3346) cast across the brow/cheek/neck. Do NOT make skin realistic peach or pure cream.
- Stylized sharp gothic anime eyes with dark upper lash line (#252130) and tiny crisp cream highlight pixel(s) (#F3D7BF).
- Framing: shoulders-up 3/4 bust with a clean curved/tapered shoulder crop at the bottom (no straight horizontal cutoff), generous empty margin on all 4 sides.
- BACKGROUND: 100% solid uniform flat pure magenta (#FF00FF) filling every pixel outside the character silhouette. Zero cast shadows, zero scenery.
```

### 5.2 Plantilla Reutilizable para Futuros Héroes (Roster de 20)
```text
Create ONE shoulders-up 3/4 bust character portrait facing slightly left:
- Archetype / Role: <CLASE Y ACTITUD>
- Hair / Headgear: <CABELLO, SOMBRERO, CAPUCHA O CUERNOS Y SU COLOR EXACT>
- Face & Expression: <EXPRESIÓN, CICATRIZ, MÁSCARA O MARCA EN LA FRENTE>
- Shoulders & Outfit: <CUELLO, CAPA, BUFANDA, ARMADURA O ACCESORIO FIRMA>
- Dominant Color Balance: <ELEGIR ARQUETIPO A/B/C/D DE LA SECCIÓN 3>
[PEGAR BLOQUE TÉCNICO COMPARTIDO]
```

### 5.3 Prompt Listo — 1. Mago Errante (`mage` · `128×148`)
```text
Create ONE shoulders-up 3/4 bust character portrait of a mysterious Wandering Arcanist ("Mago Errante") facing slightly left, cool calm expression:
- Headgear: tall crooked pointed dark slate witch/wizard hat (#2B3346 with #252130 deep brim shadow and subtle #57705D lit upper plane) tilted jauntily, casting a sharp hard diagonal shadow across the upper forehead and eyes.
- Hair: messy warm bone cream (#F3D7BF) short bob hair peeking out from under the hat with #57705D shaded back locks and #252130 dark undercuts.
- Face: muted sage green skin (#57705D) with hard angular #2B3346 shadow across the nose/upper cheek, sharp calm eyes with tiny #F3D7BF specular dots and faint #F2506E crimson iris glints.
- Outfit: bold thick wrapped vivid crimson scarf (#F2506E with #252130 deep fold shadows) covering the lower neck/chin and sweeping across the right shoulder, layered over a warm cream traveling cloak (#F3D7BF with #57705D/#2B3346 folds).
- Dominant Color Balance: Slate/Cream/Crimson roughly balanced (~25% slate, ~25% cream, ~20% sage, ~15% void, ~15% crimson).
[PEGAR BLOQUE TÉCNICO COMPARTIDO]
```

### 5.4 Prompt Listo — 2. Ishamel (`ishamel` · `128×148`)
```text
Create ONE shoulders-up 3/4 bust character portrait of a fierce HUMAN female military commander ("Ishamel") facing slightly left, intense confident slight smirk:
- STRICTLY HUMAN ANATOMY: normal human ears, smooth human face and neck. ABSOLUTELY NO horns, NO scales, NO pointed/elf ears, NO reptile eyes, NO wings, NO dragon features anywhere on her body. (Her coat and hair are purely classic gothic naval/military fantasy.)
- Hair & Headband: long lush wavy vivid crimson hair (#F2506E) swept back behind a thin dark slate headband (#2B3346/#252130), with soft side-parted crimson bangs framing her face and billowing hair locks carved with sharp #252130 interior shadow shapes.
- Face: smooth muted sage green skin (#57705D) with a crisp angular #2B3346 shadow cutting across the brow/cheek/jaw/neck; fierce narrow determined dark eyes with tiny #F3D7BF catchlights and sharp #252130 upper lashes; tiny #F3D7BF specular dot on cheek and lip.
- Outfit: high-collared dark slate military hussar commander coat (#2B3346 with #252130 deep collar folds), ornate warm cream shoulder epaulets, cream lapel trim, and signature horizontal cream braided frogs/lacing bars across the upper chest (#F3D7BF), plus a hint of muted sage tactical sash (#57705D) at the lower crop.
- Dominant Color Balance (Archetype B - Crimson Hair): ~38% crimson (#F2506E), ~26% sage (#57705D), ~18% slate (#2B3346), ~13% void (#252130), ~5% cream (#F3D7BF — strictly tiny highlights, epaulets, lapel trim, and chest braiding).
[PEGAR BLOQUE TÉCNICO COMPARTIDO]
```

### 5.5 Prompt Listo — 3. Aurel & Véspera (`eclipse` · `192×148` dúo)
```text
Create ONE wide shoulders-up DUAL bust portrait showing two inseparable women side-by-side at matching shoulder height (a composed Demon woman on the LEFT and a serene veiled Angel woman on the RIGHT), slightly turned inward toward each other:
- LEFT — Véspera (Demon in tailored suit): slender curved dark slate horns (#2B3346 with #252130 base shadow) rising from messy warm cream bob hair (#F3D7BF with #57705D back shade). Calm poised half-shadowed expression on muted sage skin (#57705D) with angular #2B3346 shadow. Tailored dark slate suit jacket (#2B3346/#252130), muted sage buttoned waistcoat (#57705D), crisp cream shirt collar (#F3D7BF), tiny vivid crimson lapel rose (#F2506E) and subtle crimson eye glint.
- RIGHT — Aurel (Veiled Angel): warm cream hooded veil (#F3D7BF with #57705D shaded folds) pulled low over the eyes casting a deep sharp #252130 shadow band across her upper face. Delicate small cream feathered head-wings protruding from both sides of the veil. Floating slightly above the hood: a thin crisp cream ellipse halo (#F3D7BF) with a tiny vivid crimson diamond gem (#F2506E) centered inside. One faint glowing crimson eye peeking out from the shadow, serene enigmatic slight smile on sage skin (#57705D), thick cream braid resting over her cream robe shoulder with delicate crimson trim (#F2506E).
- Clear silhouette separation between both women with clean magenta (#FF00FF) margin around outer hair, horns, wings, and halo.
[PEGAR BLOQUE TÉCNICO COMPARTIDO]
```

---

## 6. Post-Proceso Automático (`scripts/process-portrait.mjs`)

**Ningún PNG crudo va directo a `frontend/public/characters/<personaje>/portrait/`.** Todo retrato pasa por:

```powershell
node scripts/process-portrait.mjs <entrada.png> <salida.png> --width 128 --height 148
# Para dúo (Aurel & Véspera):
node scripts/process-portrait.mjs <entrada.png> <salida.png> --width 192 --height 148
```

El script ejecuta de forma determinista:
1. Decodifica PNG (`RGB` o `RGBA`, sin dependencias externas).
2. Elimina fondo `#FF00FF` mediante **flood-fill desde los 4 bordes** (tolerancia configurable para limpiar contaminación magenta de antialiasing en bordes externos sin tocar los ojos/pelo `#F2506E`).
3. Recorta al *bounding box* opaco y encuadra con margen transparente `≥ 4 px` dentro del lienzo objetivo.
4. Remuestrea con **nearest-neighbor** a `128×148` (solo) o `192×148` (dúo).
5. **Cuantiza estrictamente a los 5 hex oficiales** con alfa binario (`0` o `255`), protegiendo el matiz saturado `#F2506E` para que el pelo/acentos rojos no deriven a `#57705D`/`#2B3346`.
6. Emite auditoría automática: dimensiones, `% opaco`, `colores únicos ≤ 5`, `semi-alfa = 0%` y reparto `%` de `V/S/G/C/R`.

---

## 7. Checklist Obligatoria de QA Artístico (10 Puntos)

- [ ] **Paleta pura (`≤ 5` colores):** 100% de píxeles opacos pertenecen exactamente a `#252130`, `#2B3346`, `#57705D`, `#F3D7BF`, `#F2506E`.
- [ ] **Alfa binario:** `0` píxeles semitransparentes; cero halos magenta o blancos al probar sobre `#252130` y `#2B3346`.
- [ ] **Sin contorno exterior tipo sticker (*lineless*):** bordes de cabello, sombrero, velo y hombros cortan limpio contra el fondo.
- [ ] **Piel en sage (`#57705D`):** sombra angular dura `#2B3346` y **no** piel durazno ni crema plana.
- [ ] **Expresividad de ojos:** pestaña `#252130` marcada y micro-brillos puntuales `#F3D7BF` legibles a tamaño real.
- [ ] **Presupuesto de arquetipo coherente (§3):** p. ej. Ishamel dominada por `R/G` (`C ≤ 5%`); Aurel luminosa en `C`.
- [ ] **Corte inferior limpio:** hombros curvados o en V, nunca bloque rectangular truncado.
- [ ] **Margen libre `≥ 4 px`:** sin recortes en puntas de sombrero, pelo, cuernos, alas o halo.
- [ ] **Prueba sobre estela real (`.showcase-stele-frame`):** lectura inmediata sobre el gradiente radial `#F2506E` y con `statueRedSignal` activo.
- [ ] **Peso liviano (`< 12 KB` por retrato PNG):** renderizado con `image-rendering: pixelated; crisp-edges;`.
