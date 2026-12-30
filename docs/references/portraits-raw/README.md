# Retratos Originales (Fondo Magenta `#FF00FF`) — Prompts e Instrucciones

Respaldo histórico de los prompts de los retratos originales. Los archivos `*-raw.jpg` ahora viven junto a cada personaje en `frontend/public/characters/<personaje>/raw/` y las salidas finales en `frontend/public/characters/<personaje>/portrait/` (ver [PORTRAIT_STYLE_GUIDE.md](../../PORTRAIT_STYLE_GUIDE.md) y [AGENTS.md](../../../AGENTS.md)).

| Archivo | Héroe | Origen | Aspecto | Salida final en el juego |
| :--- | :--- | :--- | :---: | :--- |
| `mage/raw/mage-raw.jpg` | Mago Errante | Nano Banana (`gemini-nano-banana-3`) | `3:4` | `frontend/public/characters/mage/portrait/portrait-mage.png` (`128×148`, `2126 B`) |
| `ishamel/raw/ishamel-raw.jpg` | Ishamel (`v3`, humana, seria e imponente + retoque PSD + curva) | Nano Banana (`gemini-nano-banana-3`) + PSD | `3:4` | `frontend/public/characters/ishamel/portrait/portrait-ishamel.png` (`128×148`, `4378 B`) |
| `eclipse/raw/eclipse-raw.jpg` | Aurel & Véspera (dúo) | Nano Banana (`gemini-nano-banana-3`) | `4:3` | `frontend/public/characters/eclipse/portrait/portrait-eclipse.png` (`192×148`, `4246 B`) |

## Flujo Común de Post-Proceso

1. Si el archivo original es `.jpg`, convertir primero a `.png` sin pérdida (p. ej. con `System.Drawing` en PowerShell):
   ```powershell
   Add-Type -AssemblyName System.Drawing
   $img = [System.Drawing.Image]::FromFile('frontend/public/characters/<personaje>/raw/<archivo>.jpg')
   $img.Save('<archivo>.png', [System.Drawing.Imaging.ImageFormat]::Png)
   $img.Dispose()
   ```
2. Ejecutar [process-portrait.mjs](../../../scripts/process-portrait.mjs) (flood-fill desde los 4 bordes, limpieza de bolsillos internos `#FF00FF`, recorte con margen `>= 4 px`, muestreo por centro de píxel `+0.5`, cuantización estricta a los 5 colores y alfa binario `0`/`255`).

---

## 1. `mage-raw.jpg` — Mago Errante (`portrait-mage.png`)

- **Herramienta:** Nano Banana (`generate_image`, modelo `gemini-nano-banana-3`)
- **Parámetros:** `AspectRatio: "3:4"` · `ImageName: "wandering_arcanist_portrait"`
- **Comando de post-proceso:**
  ```powershell
  node scripts/process-portrait.mjs mage-raw.png frontend/public/characters/mage/portrait/portrait-mage.png --width 128 --height 148
  ```
- **Notas:** El muestreo por centro de píxel (`+0.5`) en `process-portrait.mjs` preservó la línea de boca, las cejas y los brillos crema/carmesí de los ojos. Sin retoques manuales.

### Prompt exacto utilizado
```text
Create ONE shoulders-up 3/4 bust character portrait of a mysterious Wandering Arcanist facing slightly left, cool calm expression:
- Headgear: tall crooked pointed dark slate witch/wizard hat (#2B3346 with #252130 deep brim shadow and subtle #57705D lit upper plane) tilted jauntily, casting a sharp hard diagonal shadow across the upper forehead and eyes.
- Hair: messy warm bone cream (#F3D7BF) short bob hair peeking out from under the hat with #57705D shaded back locks and #252130 dark undercuts.
- Face: muted sage green skin (#57705D) with hard angular #2B3346 shadow across the nose/upper cheek, sharp calm eyes with tiny #F3D7BF specular dots and faint #F2506E crimson iris glints.
- Outfit: bold thick wrapped vivid crimson scarf (#F2506E with #252130 deep fold shadows) covering the lower neck/chin and sweeping across the right shoulder, layered over a warm cream traveling cloak (#F3D7BF with #57705D/#2B3346 folds).
- Dominant Color Balance: Slate/Cream/Crimson roughly balanced (~25% slate, ~25% cream, ~20% sage, ~15% void, ~15% crimson).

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

---

## 2. `ishamel-raw.jpg` — Ishamel (`portrait-ishamel.png` · `v3`)

- **Herramienta:** Nano Banana (`generate_image`, modelo `gemini-nano-banana-3`)
- **Parámetros:** `AspectRatio: "3:4"` · `ImageName: "ishamel_human_portrait_v3"`
- **Comando de post-proceso:**
  ```powershell
  node scripts/process-portrait.mjs ishamel-raw.png frontend/public/characters/ishamel/portrait/portrait-ishamel.png --width 128 --height 148
  ```
- **Notas y métricas:** `128×148` · `4378 B` · `opaco=60.0%` · `5` colores exactos · `alfa_binario=100%`. Sin banda diagonal verde, retoque manual desde `portrait-ishamel.psd` (`(1)` con bandas de brillo limpias en el flequillo/cabello y `8` px `#000000` normalizados a `#252130`) y recorte curvo elíptico inferior (`cx=64, cy=114, rx=58, ry=29.8`, `542` px) igualado a `Mago Errante`, `Aurel` y `Véspera`.
- **Por qué se descartaron borradores previos:**
  - Primer borrador (`"Draconic Military Commander"`): dibujó cuernos, escamas y orejas puntiagudas. Regla: usar siempre `STRICTLY HUMAN ANATOMY` cuando el tema dracónico sea solo de sus poderes.
  - `v2`: conservaba una media sonrisa suave y un rostro más redondeado; `v3` fijó expresión seria/estoica, ojos carmesí afilados y estética anime refinada acorde a `Mago Errante` y `Aurel & Véspera`.

### Prompt exacto utilizado
```text
Create ONE shoulders-up 3/4 bust character portrait of a strikingly beautiful, serious, and imposing young HUMAN female military commander in a sharp dark-gothic anime style, facing slightly left with chin subtly lifted so she looks proud, stern, and commanding down toward the viewer:
- STRICTLY HUMAN ANATOMY: delicate normal human ears, smooth human face and slender neck. ABSOLUTELY NO horns, NO scales, NO pointed/elf ears, NO reptile eyes, NO wings, NO dragon features.
- EXPRESSION (CRITICAL): 100% SERIOUS, STOIC, UNSMILING, INTENSE, AND IMPOSING. Firm closed lips (NO smile, NO smirk, NO grin). Sharp refined anime jawline, slightly narrowed piercing fierce eyes with bold dark upper lashes (#252130), sharp intense crimson iris glints (#F2506E), tiny crisp cream specular catchlights (#F3D7BF), and firm straight-angled fierce eyebrows. Exudes noble fury, discipline, and lethal authority.
- HAIR & HEADBAND: abundant, long, voluminous, dramatic wavy crimson hair (#F2506E) cascading richly over and behind both shoulders, with bold dynamic sharp layered side-swept bangs framing her face and forehead (carved with crisp angular #252130 deep shadow wedges) held back by a sleek thin dark slate headband (#2B3346/#252130).
- FACE & SKIN: smooth muted sage green skin (#57705D) with a razor-sharp angular slate shadow plane (#2B3346) cutting across one temple/cheek/jawline and under the chin; tiny crisp cream specular glint (#F3D7BF) on cheekbone and lower lip.
- OUTFIT: proud upright tailored high-collared dark slate military hussar commander coat (#2B3346 with deep #252130 inner collar folds), sharp ornate cream shoulder epaulets (#F3D7BF), crisp cream lapel/collar trim (#F3D7BF), and neat horizontal cream braided frogs/lacing bars across the upper chest (#F3D7BF). ABSOLUTELY NO diagonal sash, NO green chest strap, NO belt across the chest.
- Dominant Color Balance (Archetype B - Crimson Hair): ~38% crimson (#F2506E), ~26% sage (#57705D), ~19% slate (#2B3346), ~12% void (#252130), ~5% cream (#F3D7BF — strictly tiny highlights, epaulets, lapel trim, and chest braiding).

STYLE & TECHNICAL CONSTRAINTS (STRICT):
- Sharp dark gothic indie-game anime bust portrait matching the exact sleek refined art style of "20 Minutes Till Dawn" character select portraits (crisp vector-like low-resolution cel-shading, NOT Western cartoon, NOT soft/round face, crisp hard edges).
- LINELESS OUTER SILHOUETTE: NO thick black outline wrapping the outside of the character; outer hair, coat, and shoulders cut directly and sharply against the flat background. Use #252130 ONLY for interior shadow shapes, bangs cast shadows, collar recesses, eyelashes, and deep folds.
- Hard-edged flat color blocks ONLY: NO smooth gradients, NO soft airbrush shading, NO painterly strokes, NO anti-aliasing blur, NO outer glow, NO bloom, NO halftones, NO text, NO frame, NO circle.
- STRICT 5-COLOR PALETTE ONLY (zero extra hues, zero grey, zero peach, zero white, zero gold/yellow): #252130, #2B3346, #57705D, #F3D7BF, #F2506E. Skin MUST be muted sage green (#57705D) with angular #2B3346 shadow (NOT peach, NOT cream).
- Framing: shoulders-up 3/4 bust with clean curved shoulder crop at the bottom and generous empty margin on all 4 sides.
- BACKGROUND: 100% solid uniform flat pure magenta (#FF00FF) filling every pixel outside the character silhouette. Zero scenery, zero cast shadows.
```

---

## 3. `eclipse-raw.jpg` — Aurel & Véspera (`portrait-eclipse.png`)

- **Herramienta:** Nano Banana (`generate_image`, modelo `gemini-nano-banana-3`)
- **Parámetros:** `AspectRatio: "4:3"` · `ImageName: "vespera_aurel_dual_portrait"`
- **Comando de post-proceso:**
  ```powershell
  node scripts/process-portrait.mjs eclipse-raw.png frontend/public/characters/eclipse/portrait/portrait-eclipse.png --width 192 --height 148
  ```
- **Notas:** `process-portrait.mjs` eliminó automáticamente el `#FF00FF` encerrado dentro del halo de Aurel (sin perforar la gema `#F2506E`) y limpió el halo de borde 1px magenta+crema (`b > 140`) en la punta del ala izquierda.

### Prompt exacto utilizado
```text
Minimalist dark gothic indie-game character bust portrait inspired by "20 Minutes Till Dawn" character select portraits, clean vector-like low-resolution cel-shading rendered with crisp hard pixel edges, NO text, NO frame, NO circle.

ONE wide shoulders-up DUAL bust portrait showing two inseparable women side-by-side at matching shoulder height, slightly turned inward toward each other, with clear silhouette separation between both women and generous empty margin on all 4 sides, and a clean curved/tapered shoulder crop at the bottom (no straight horizontal cutoff):

- LEFT — Véspera (Demon in tailored suit): slender curved dark slate horns (#2B3346 with #252130 base shadow) rising from messy warm cream bob hair (#F3D7BF with #57705D back shade). Calm poised half-shadowed expression on muted sage green skin (#57705D) with sharp angular #2B3346 shadow cast across brow/cheek/neck. Stylized sharp gothic anime eyes with dark upper lash line (#252130), tiny crisp cream highlight dots (#F3D7BF), and subtle vivid crimson eye glint (#F2506E). Tailored dark slate suit jacket (#2B3346 and #252130), muted sage buttoned waistcoat (#57705D), crisp cream shirt collar (#F3D7BF), and a tiny vivid crimson lapel rose (#F2506E).

- RIGHT — Aurel (Veiled Angel): warm cream hooded veil (#F3D7BF with #57705D shaded folds) pulled low over the eyes casting a deep sharp #252130 shadow band across her upper face. Delicate small cream feathered head-wings (#F3D7BF) protruding from both sides of the veil. Floating slightly above the hood: a thin crisp cream ellipse halo (#F3D7BF) with a tiny vivid crimson diamond gem (#F2506E) centered inside. One faint glowing vivid crimson eye (#F2506E with tiny #F3D7BF highlight dot) peeking out from the shadow, serene enigmatic slight smile on muted sage green skin (#57705D) with #2B3346 shadow, thick cream braid (#F3D7BF) resting over her cream robe shoulder (#F3D7BF) with delicate crimson trim (#F2506E).

STRICT STYLE & TECHNICAL CONSTRAINTS:
- LINELESS OUTER SILHOUETTE: NO thick black outline wrapping the outside of either character; outer hair, horns, veil, wings, halo, and shoulders cut directly and sharply against the flat background. Use #252130 ONLY for interior shadow shapes, bangs/hood cast shadows, collar recesses, eyelashes, and deep fabric folds.
- Hard-edged flat color blocks ONLY: NO smooth gradients, NO soft airbrush shading, NO painterly strokes, NO anti-aliasing blur, NO outer glow, NO bloom, NO halftones.
- STRICT 5-COLOR PALETTE ONLY (zero extra hues, zero grey, zero peach, zero white):
  1. #252130 (deep void purple-black: deepest interior shadows, eyelashes, dark undercuts)
  2. #2B3346 (dark slate blue-grey: angular hard shadows on skin, horns, tailored dark suit)
  3. #57705D (muted sage green: skin tone base for both women, muted midtones, waistcoat, veil shading)
  4. #F3D7BF (warm bone cream: light hair, veil, wings, halo, shirt collar, tiny crisp specular dots in eyes/nose/lips)
  5. #F2506E (vivid crimson pink-red: lapel rose, subtle eye glint, halo diamond gem, robe trim)
- BACKGROUND: 100% solid uniform flat pure magenta (#FF00FF) filling every pixel outside the character silhouettes, including clean magenta margin between both women and around outer hair, horns, wings, and halo. Zero cast shadows, zero scenery.
```
