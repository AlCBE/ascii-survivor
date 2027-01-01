import { APP_VERSION } from './app-version';

export type PatchSectionKind = 'added' | 'improved' | 'fixed';

export interface PatchNoteSection {
  kind: PatchSectionKind;
  label: string;
  items: readonly string[];
}

export interface PatchNoteEntry {
  version: string;
  date: string;
  title: string;
  badge?: string;
  sections: readonly PatchNoteSection[];
}

export const PATCH_NOTES: readonly PatchNoteEntry[] = [
  {
    version: APP_VERSION,
    date: '2027-01-01',
    title: 'Arena de Jefes (Duelos 1 vs 1 con Build Lista)',
    badge: 'ACTUAL',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          '**Arena de Jefes desde el menú principal (`ARENA DE JEFES`):** incluye dos modos `1 vs 1`: **`SOUL · SIN ÍTEMS`** (`0` mejoras, `1` solo dash de `2.6s`, `2` corazones, jefe con vida alta y ataques/orbes acelerados para un duelo extremo, más sello **`SIN DAÑO`** y contador de intentos) y **`CON BUILD DE ACTO`** (`Normal`, `Elemental`, `Híbrido`, `Invocación`).',
          '**`4` builds pre-equipadas acordes al Acto del Jefe:** `Normal`, `Elemental`, `Híbrido` e `Invocación` con sus mejoras válidas, sinergias activas y tomos de Jefe correspondientes (`0/1/2/3`), sin intro ni oleadas molestas.',
          '**Flujo rápido de prueba:** al pausar o terminar el duelo podés pulsar `REPETIR DUELO` o `CAMBIAR JEFE` para volver directo al selector de la Arena.'
        ]
      }
    ]
  },
  {
    version: 'v0.18.0',
    date: '2027-01-01',
    title: 'Heraldo 3 Fases, Corte Curvo del Centauro y Gran Balanceo',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          '**Heraldo de la Noche (`18:30`) rediseñado en 3 Fases:** `Fase 1` (`100-66%`) con Guillotina (`1`) y Embestida en picada (`M1`); `Fase 2` (`66-33%`) suma Caída en X (`4`) y Zigzag Z (`M2`); `Fase 3` (`< 33%`, aura carmesí constante) abre con **Sol Negro** (`10`, espiral de 16 orbes lentos respetando tope `26`), suma **Clones ilusorios** (`M5`) y evoluciona a **Doble Caída** (estrella de 8 fisuras).',
          '**Aurel & Véspera (`Eclipse`) con 2 cargas de Dash permanentes:** cooldown exclusivo de **`6.5s` por carga** (sin alterar `4.8s` del tomo `Paso Espectral` en los demás héroes) para alternar relevo y esquiva con criterio táctico.'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          '**Centauro del Velo (`14:00`):** reemplaza la ráfaga de conos por **Corte Gigante Curvo** (`0` orbes, dirección fijada en telegrafiado, marca curva persistente en el suelo).',
          '**Coloso de Espinas (`09:00`):** suavizada la `Fase 3` (disparo lateral de dash `0.08s -> 0.11s`, velocidad de orbes `195 -> 172 px/s`).',
          '**Balanceo integral de armas, cartas y dificultad (validado con `>2.500` partidas simuladas):** `Ballesta del Vacío` con `46` daño / `1.18s` recarga y virotes pesados que garantizan Fuego/Escarcha, duplican chance de Raíces y cargan Rayo el doble de rápido; `Doble Disparo` (`-15%` cadencia), `Fuego en Abanico` (`+1` proy. / `+5%` cadencia) y `Rebote Arcano` (`68%`, `Pinball Letal +10%`); buff real a **Invocaciones** (`Dagas Errantes` `26` daño / `0.72s` / `2` perf., `Cría Dragón` `30` daño / `0.85s`, `Eco de Rebote` `0.18s`, `Tomo de la Legión +60%`), **Fuego** (`Bola de Fuego` cada `4` disparos, `44` base, CD `0.45s`) y `Filo de Cristal` (`+55%` daño, `+20%` elem.); **Unión 180°** de Eclipse (`7s`, CD `8s`, radio `64px`, `70%` daño espejo); estelas de Ishamel devueltas a `10` daño base y escalado enemigo `q: 0.032 -> 0.038` (`+13%` HP a los `20m`).'
        ]
      },
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          '**Tope real de proyectiles enemigos con Jefe activo (`32 -> 26`):** los tiradores comunes ahora verifican también el total global (`state.enemyBullets.length < 26`) antes de disparar.',
          '**Banner de transición del Heraldo:** conserva correctamente `FASE 2` y `FASE 3` sin anteponer `FASE 2:` a la tercera fase.'
        ]
      }
    ]
  },
  {
    version: 'v0.17.0',
    date: '2026-12-31',
    title: 'Nuevo Jefe 3: El Centauro del Velo (0 Orbes)',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          '**Nuevo Jefe 3 (`14:00`) — `El Centauro del Velo`:** reemplaza a `La Tejedora del Eclipse` con una tira pixel-art de `5 frames` (`76×68 @ 2×`, 5 colores exactos, sin halo magenta): velo fúnebre `#57705D` con banda ritual `#F2506E`, anatomía equina sutilmente lovecraftiana y guadaña colosal con runa.',
          '**Kit de combate 100% cuerpo a cuerpo (0 orbes enemigos):** en `Fase 1` arroja la guadaña girando, se clava en el suelo y embiste a gran velocidad por un carril con flechas para recuperarla; en `Fase 2` (`< 50% HP`) suma **Doble Dash cruzado en `X`**, **Tajo `X` secuencial** tras recuperar/cerrar distancia y **Ráfaga frontal de ondas curvas** (con dirección congelada para castigar por la espalda).',
          '**VFX afilados (`centaur-vfx-renderer.ts`):** cortes curvos con puntas de aguja, destello central de 4 puntas, grietas oscuras persistentes en el suelo, guadaña pixel-art rotando con estela y ecos carmesí en dash.'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          '**Lectura en combate y esquivas perfectas:** todos los ataques del Centauro respetan i-frames del Dash (`ESQUIVA`), activan `hit-stop` y ampliaron el margen de cull de jefes (`120 -> 136 px`) para `76×68 @ 2×`.'
        ]
      }
    ]
  },
  {
    version: 'v0.16.0',
    date: '2026-12-31',
    title: 'Coloso de Espinas (3 Fases) y Heraldo de la Noche',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          '**Nuevo diseño de Jefe 2 — `El Coloso de Espinas` (`09:00`, 3 fases):** tres tiras pixel-art de `5 frames` (`60×64 @ 2×`, 5 colores exactos) que pierden armadura al `66%` y `33%` de vida (`F1` acorazado, `F2` con venas carmesí y grietas de hueso, `F3` con cráneo y costillar expuestos).',
          '**Nuevo diseño de Jefe Final — `Heraldo de la Noche` (`18:30`):** tira horizontal de `5 frames` (`72×68 @ 2×`, 5 colores exactos) con halo flotante, máscara eclipse `#F2506E` luminosa en `F0-F4`, runas en la alabarda y tajo final completo.'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          '**Combate renovado del Coloso:** salto parabólico real `A -> B` con sombra anclada (sin teletransporte ni daño en el aire), pisadas pesadas con polvo/piedritas pixel-art, estallido radial + desprendimiento de placas de armadura al cambiar de fase, velocidad `1.0x / 1.28x / 1.55x` y doble dash en `F2/F3` disparando pares laterales perpendiculares (`±90°`).',
          '**Compatibilidad y nitidez:** `boss-strip-store.ts` precarga las fases del Coloso con fallback limpio y `canvas-renderer.ts` amplía el margen de cull de jefes (`110 -> 120 px`) para el Heraldo `72×68 @ 2×`. `La Tejedora del Eclipse` mantiene su sprite de `v0.15.0` sin cambios.'
        ]
      }
    ]
  },
  {
    version: 'v0.15.0',
    date: '2026-12-30',
    title: 'Bestiario Expandido, La Tejedora del Eclipse y VFX Pixel-Art',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          '**3 nuevos enemigos con tiras de 4 frames (5 colores exactos):** `Sabueso del Eclipse` (`02:00+`, manadas rápidas que flanquean, tope `20`), `Lamprea Abisal` (`06:00+`, parásito que telegrafía explosión circular de esporas `r = 60 px` al morir, tope `10`) y `Bastión del Umbral` (`09:00+`, escudo torre frontal `-50%` daño directo no perforante, tope `5`).',
          '**Nuevas tiras de 4 frames para `Cultista` y `Bruto`:** sprites pixel-art renovados con `scripts/process-enemy-strip.mjs`, manteniendo `dawn-entities.png` intacto como respaldo.',
          '**Nuevo diseño de Jefe 3 — `La Tejedora del Eclipse` (`14:00`):** tira horizontal de `5 frames` (`56×64 @ 2×`) con máscara de porcelana, 4 brazos consistentes en aviso/ataque/flotación y estela carmesí al deslizarse (`boss-strip-store.ts`).',
          '**VFX de suelo 100% pixel-art (`enemy-ground-vfx.ts`):** polvo y piedritas rebotando tras el `Sabueso`, pisotones pesados del `Bruto` (con impacto `SLAM`), marcha pesada y gran estallido de tierra/piedras cuando el `Bastión` planta el escudo, y **charco orgánico visceral** al estallar la `Lamprea Abisal`.'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          '**Animaciones procedurales (`enemy-motion-renderer.ts`):** squash & stretch anclado al suelo, anticipación/recuperación de ataque, retroceso elástico al impacto y micro-variación por enemigo.'
        ]
      },
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          '**Explosión de `Lamprea Abisal` fiel a la hitbox real:** reemplazado el charco cuadrado por 16 celdas orgánicas irregulares, eliminada la onda circular genérica y remarcada la zona de aviso circular exacta (`r = 60 px`) con 4 marcas cardinales `#F3D7BF`.',
          '**Artefactos de pies y escudo:** eliminadas las manchas oscuras bajo `Bruto`/`Bastión` en `F2`/`SLAM`, quitada la barra verde flotante sobre el escudo en bloqueo (`BLQ`) y limpiados 3 píxeles carmesí sueltos en `brute-strip-4f.png`.'
        ]
      }
    ]
  },
  {
    version: 'v0.14.4',
    date: '2026-12-29',
    title: 'Ishamel v3 Retocada, Retratos Nivelados y Móvil Sin Scroll',
    sections: [
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          '**Nuevo retrato de Ishamel (`v3` + retoque PSD):** rostro serio e imponente con mirada carmesí `#F2506E`, bandas de brillo limpias en el cabello, `5` colores exactos y **recorte curvo elíptico inferior** igualado a `Mago Errante`, `Aurel` y `Véspera`.',
          '**Escala uniforme en las cartas de tarot (`--portrait-scale`):** compensación CSS sin tocar píxeles (`Mago 1.00`, `Ishamel 0.86`, `Aurel 1.05`, `Véspera 1.07`) para que todos los retratos compartan ancho de hombros y altura de ojos.',
          '**Selector de personajes y armas móvil sin scroll:** en vertical (`portrait`) y horizontal (`landscape`) todo entra en `100dvh`, con **carrusel horizontal de 1 fila y flechas pixel-art `<` / `>`** (íconos completos sin recortes), **márgenes seguros `env(safe-area-inset-*)`** para pantallas curvas/cámaras, botón **`VOLVER`** centrado y **`ENTRAR A LA NOCHE`** alineado bajo la columna derecha.'
        ]
      },
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          '**Marco de monstruos con señal roja en móvil vertical (`Vertical A-1`):** corregido el recorte vertical provocado por `width: 32vw` + `object-fit: cover` sobre los sprites `90×180`; ahora preserva la proporción curva `1:2` (`56vw`, `-16vw`, fade suave arriba y abajo), manteniendo el diseño horizontal intacto.'
        ]
      }
    ]
  },
  {
    version: 'v0.14.3',
    date: '2026-12-28',
    title: 'Retratos Busto Pixel-Art de Héroes en el Selector',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          '**Retratos busto pixel-art (5 colores exactos) en la estela del selector:** `Mago Errante` (`128×148`), `Ishamel` humana con vincha oscura y casaca militar con alamares crema sin banda diagonal (`128×148`), y el dúo `Aurel & Véspera` (`192×148`, halo limpio con gema `#F2506E`).',
          '**Pipeline y guía de retratos:** añadidos `docs/PORTRAIT_STYLE_GUIDE.md`, el post-procesador determinista `scripts/process-portrait.mjs` y el respaldo de originales con fondo `#FF00FF` en `docs/references/portraits-raw/`.'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          '**Encuadre adaptable y nítido:** los retratos se anclan sobre la base de `.showcase-stele-frame` con `image-rendering: pixelated; crisp-edges;` en escritorio, móvil vertical y horizontal, respetando los sprites compactos de la grilla `6×2`.',
          '**Cuantización más fiel en `process-portrait.mjs`:** muestreo por centro de píxel (`+0.5`), limpieza de bolsillos `#FF00FF` internos, filtro de halo magenta+crema en bordes y protección de tonos ocre/dorados para evitar manchas carmesí.'
        ]
      }
    ]
  },
  {
    version: 'v0.14.2',
    date: '2026-12-26',
    title: 'Portada Gótica, Estatuas con Señal Roja y Tablilla Unificada 12+12',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          '**Título gótico pixel-art (`ASCII SURVIVOR`)** en la paleta estricta de 5 colores (`title-ascii.svg` y `title-survivor.svg`).',
          '**Laterales simétricos de estatuas de monstruos reales** (`boss`, `eyebat`, `shadow`, `cultist` y `brute`) extraídos de `dawn-entities.png`, con una capa independiente de **reflejo rojo `#F2506E` que pulsa lentamente como una señal**.',
          '**Selector de tablilla de piedra preparado para el futuro (`12+12`):** grillas fijas **`6×2`** para **12 personajes** (`3/12` activos + 9 nichos reservados) y **12 armas** (`4/12` activas + 8 nichos reservados), adaptables a `4×3` en móvil vertical.'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          '**Interfaz unificada de tablilla cincelada:** `Notas de Parche`, `Opciones`, `Opciones · Mando`, `Ramas y Mejoras`, `Pausa` (y todos sus submenús), `Tomo de Jefe` y `Fin de Partida / Victoria` comparten el mismo lenguaje visual (`border-radius: 0`, bisel triple `#252130` / `#57705D` / `#252130`, esquineras pixel-art y botones `dawn-btn`).',
          '**Animaciones fluidas y medidas fijas:** entrada coreografiada al tocar **`JUGAR`**, velo de sello carmesí sobre la estela del héroe, salida animada al tocar **`VOLVER`** (`300ms`), cero saltos de tamaño entre textos largos o armas y transiciones suaves de hover/salida.'
        ]
      }
    ]
  },
  {
    version: 'v0.14.1',
    date: '2026-12-25',
    title: 'Soporte de Mando, Balance de Ishamel y Jefes, y Fuego de Invocación Invertido',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          '**Soporte nativo de mando / joystick (Gamepad API):** compatible con Xbox, PlayStation y controles estándar por USB o Bluetooth (PC y móvil). Incluye **mapeo configurable de botones y guía visual** dentro de **Opciones** (menú principal) y **Pausa → Controles Mando** (con auto-fuego del stick derecho activable/desactivable, intercambio automático ante conflictos y persistencia local), indicador **`MANDO`** en el HUD y retícula sincronizada.'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          '**Ishamel (camino de fuego más justo):** sus disparos dragón, la ráfaga de **`Tambor Relámpago`** y el aliento de **`Cría Dragón` / `Dragón Anciano`** ahora tienen **`35%`** de probabilidad de dejar camino de fuego en el suelo; la **Quemadura** con **`Aliento Abrasador`** aplica al **`100%`** mientras el suelo arda.',
          '**Jefes más exigentes (`+50%` HP base):** los 4 Jefes suben de `480` a **`720` HP base** (manteniendo el escalado por minuto y nivel).',
          '**Lectura visual de fuego y proyectiles:** el camino de fuego de invocación ahora invierte sus colores (**exterior `cream` / núcleo `crimson`**), dejando al dragón y al fuego elemental intactos; además, balas del jugador, dragón, bola de fuego y orbes enemigos suman borde oscuro **`#252130`** para no mezclarse con las llamas.'
        ]
      },
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          'El fuego del suelo (`drawFireTrailsEmissive`) ahora se renderiza **debajo** de personajes, enemigos, invocaciones, gemas, cofres y todos los proyectiles para que nadie camine ni dispare por debajo de las llamas.'
        ]
      }
    ]
  },
  {
    version: 'v0.14.0',
    date: '2026-12-23',
    title: 'Aurel & Véspera, Guía Visual de Ramas en Level-Up y Pulido Móvil',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          '**Nuevo héroe dual — Aurel & Véspera (`Voto del Eclipse`):** dos guardianas que se relevan con **Dash** (Aurel: +1 perforación y marca **Juicio** `+15%` daño; Véspera: empuje, micro-área y marca **Ceniza** con ralentización). Al llenar el **Voto (`100`)**, el próximo Dash desata **`10.0s` de Unión 180°** disparando espalda con espalda con **doble arma real** y todos tus efectos de bala (sin clonar invocaciones).',
          '**Intro cinematográfica de moneda `50/50` (`3.35s`, tiempo congelado):** giro gigante tapando pantalla, pausa estática clara de **`1.0s`** en la cara ganadora y encogimiento fluido hacia la guardiana ya parada en el campo (con el arma oculta durante la moneda para cero solapamiento).',
          '**Sprites pixel-art propios (`5 colores estrictos`):** 6 frames de caminata/relevo cansado para **Véspera** y **Aurel**, retrato dúo del menú, **Moneda `50/50` de 4 frames**, marcas **Juicio** y **Ceniza** (`1.4x` con aura en suelo), **Sello del Voto A/B**, moneda de relevo flotando sobre la cabeza y avisos épicos de relevo/Unión.',
          '**Guía visual de Ramas y Combinaciones en Level-Up (estilo *20 Minutes Till Dawn*):** las 3 cartas lado a lado muestran **`RAMA X/4`** (`T1 · T2 · T3`) y, justo debajo sin cambiar pestañas, el árbol horizontal **`T1 ─ T2a/T2b ─ T3`** con estados, efectos y sinergias vinculadas (tamaño fijo sin saltos en PC, hoja dedicada **`VER RAMA`** en móvil vertical/horizontal y botón **`TODAS`** para ver las 13 ramas).'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          '**Pantalla completa horizontal desde el menú:** al tocar **`JUGAR`** en celular se solicita pantalla completa y se encadena el bloqueo horizontal (`landscape`) en Android Chrome (manteniendo rotación virtual en iOS).',
          '**Cámara estable en celular:** se desactiva el desplazamiento por apuntado (`lookAhead = 0`) en modo táctil para evitar mareos cuando el auto-aim cambia de blanco.',
          '**Volumen dentro de Pausa:** sliders y botones mute independientes para **`SFX`** y **`MÚS`** directamente en el menú de Pausa.'
        ]
      },
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          'Limpiados detalles de color en Véspera (píxeles rojos residuales en el rostro, puntos verdes en manga izquierda y huecos del chaleco salvia) tanto en sprites como en el retrato del menú.',
          'Corregido el solapamiento de cuerpos en la **Unión 180°** con separación de `44 px` / `34 px`, orden 2.5D por profundidad `Y` y doble sombra en el suelo.'
        ]
      }
    ]
  },
  {
    version: 'v0.13.4',
    date: '2026-12-23',
    title: 'Rebalanceo de Dificultad, Hordas más Densas y Bruto más Rápido',
    sections: [
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          '**Curva global de HP media-alta (`calculateEnemyHpScale`):** pasa de `1 + 0.22·m + 0.018·m²` a **`1 + 0.25·m + 0.032·m²`** (`min 4: +16%`, `min 8: +29%`, `min 10: +34%`, `min 15: +43%`, `min 20: +49%`). Los **4 Jefes** ganan **`+16%` a `+48%` HP real** sin apilar multiplicadores extra (`baseHp: 480` y `bossLevelScale: 0.07` conservados).',
          '**Bruto (`brute`):** velocidad base **`52 → 60 px/s`** (`+15%`) para presionar mejor detrás de tiradores.',
          '**Oleadas más densas en Actos III–IV:** `MAX_ENEMIES` **`110 → 125`**, piso de intervalo **`0.26 → 0.20s`** y `batchSize = 4` después de **`12:00`** (manteniendo tope de `12` tiradores y `16/26` orbes enemigos).'
        ]
      }
    ]
  },
  {
    version: 'v0.13.3',
    date: '2026-12-23',
    title: 'Música Adaptativa con Bucle Continuo y Menú Ralentizado',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          'Integrada la pista oficial **`game-theme.mp3`** (`4:40`, descargada en segundo plano tras la primera interacción) con **Web Audio API** y bucle continuo sin saltos (*equal-power crossfade* de `2.0s` entre **`04:26 → 00:11`**, conservando la intro en la primera vuelta y omitiendo la cola de silencio final).',
          '**Música adaptativa desde la misma pista (0 KB extra):** en el **menú** suena ralentizada (`0.78×`), filtrada (`680 Hz`) y con **reverb de catedral** para crear un ambiente sereno y gótico; al **entrar a la noche** sube suavemente a energía plena (`1.00×`); y en **Pausa / Level-Up / Cofre** aplica *ducking* cálido (`950 Hz`, `-58%` volumen) estilo *Hades* y *20 Minutes Till Dawn*.',
          'Nuevo control independiente de **`MÚSICA`** (`ACTIVA / SILENCIADA` y slider persistido, `38%` por defecto) junto a **`EFECTOS`** en el modal de `OPCIONES`, respetando el silencio global del HUD.'
        ]
      }
    ]
  },
  {
    version: 'v0.13.2',
    date: '2026-12-23',
    title: 'Sprites Pixel-Art de Raíces del Pantano y Apagado Final de Ishamel',
    sections: [
      {
        kind: 'improved',
        label: 'ARTE',
        items: [
          '**Raíces del Pantano (Mago Errante):** reemplazadas las líneas y barras provisionales por **4 sprites pixel-art de Nano Banana** en estrictos 5 colores (`brote → maraña radial → marchita` a escala entera `2×` + **enredadera de zarzas** abrazando los pies de enemigos inmovilizados).',
          '**Apagado final del camino dracónico (Ishamel):** reemplazados los rectángulos de las etapas medias/finales por **4 sprites pixel-art de Nano Banana** (`llama media → fueguitos chicos → placas agrietadas calientes → ceniza y humo`), extendiendo suavemente el enfriamiento (`0.34s → 0.54s`) para una disipación fluida sin saltos visuales.',
          'Documentado en `docs/PIXEL_ART_STYLE_GUIDE.md` (§4.5) el **estándar híbrido de animaciones**: efectos geométricos/matemáticos en código (*Vórtice Lunar*, arcos, halos) y ciclos orgánicos completos en sprites `1:1` de Nano Banana.'
        ]
      }
    ]
  },
  {
    version: 'v0.13.1',
    date: '2026-12-22',
    title: 'Menú Demoníaco sin Recuadros y Mapa Gótico Vivo en Movimiento',
    sections: [
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          'El fondo del menú principal ahora renderiza el **mapa gótico real** (`drawGothicGround`) recorriéndolo lentamente a paso de caminata (`~16–31 px/s`), con **luz de farol nocturno**, viñeta oscura y brasas ascendentes fuera de Angular Change Detection (respeta `prefers-reduced-motion`).',
          'Todos los botones del menú principal, selección (`VOLVER` / `ENTRAR A LA NOCHE`) y modales ahora son **texto con estética demoníaca sin recuadros** (flanqueo de puntas carmesí, resplandor y subrayado rúnico al pasar el cursor), manteniendo estrictamente la paleta de 5 colores.'
        ]
      }
    ]
  },
  {
    version: 'v0.13.0',
    date: '2026-12-22',
    title: 'Menú Principal Estilo Till Dawn (2 Pasos, Opciones y Códice)',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          'Nuevo flujo de inicio en **2 pasos** estilo *20 Minutes Till Dawn*: pantalla de título limpia con `ASCII SURVIVOR`, **brasas flotantes** y botón focal **`JUGAR`**, separada de la pantalla **`PREPARAR LA NOCHE`**.',
          'Nueva pantalla de selección en **2 columnas** (`2 personajes × 4 armas`) con panel de resumen en vivo (pasivas únicas, descripción y estadísticas `DMG`, `CARG`, `CAD`, `PROY`) y botón **`ENTRAR A LA NOCHE`**.',
          'Nuevo modal de **`OPCIONES`** desde el inicio: **silenciar**, **slider de volumen** (`0%–100%`, persistido en `localStorage`, botón `PROBAR`) y configuración de **controles táctiles** (`FLOTANTE / FIJO / LIBRE`, invertir joysticks y restablecer).',
          'Modal dedicado de **`RAMAS Y MEJORAS`** actualizado dinámicamente a **`13 RAMAS · 18 SINERGIAS`**.'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          'Memoria local de la última combinación `(personaje, arma)` elegida y atajos de teclado (`Enter` para avanzar y `Esc` para cerrar modales o volver al título).'
        ]
      }
    ]
  },
  {
    version: 'v0.12.1',
    date: '2026-12-22',
    title: 'Fix de Drops de XP / Super-Gema y Sprites In-Game en Selección',
    sections: [
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          'Corregido el fallo que hacía parecer que los enemigos dejaban de soltar XP al llenar el mapa: subido `MAX_GEMS` (`95 → 140`), la **Super-Gema** ahora se acerca al área visible (`≤ 300 px` si queda a `> 380 px` al fusionar o `> 520 px` al correr/hacer Dash) y los **Jefes** nunca pierden sus `140 XP` cuando el suelo está lleno.'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          'Las tarjetas de selección del menú ahora muestran provisionalmente los **sprites in-game a escala `2×`** del **Mago Errante** (`hero_0`) y de **Ishamel** (`ISHAMEL_SPRITE_FRAMES[0]`).'
        ]
      }
    ]
  },
  {
    version: 'v0.12.0',
    date: '2026-12-22',
    title: 'Grimorio del Mago Errante, Hologramas y Hechizos Pixel-Art (5 Colores)',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          '**Grimorio flotante del Mago Errante** sobre el hombro trasero (sin pisar el pentagrama del Revólver en los pies ni el Escudo Sagrado): reposa cerrado, abre y **pasa páginas** buscando el hechizo, gira un **círculo de canalización mágica** y proyecta el **holograma con scanlines** del próximo elemento (`Fuego`, `Escarcha`, `Rayo` o `Naturaleza`, aviso visual `1.15s` manteniendo el ciclo de `4.5s`).',
          'Nuevas animaciones pixel-art (estrictos **5 colores oficiales**) para **Llamarada** (3 cometas animados en abanico; *As bajo la Manga* y huracán de *Escopeta* intactos), **Escarcha** (lanzas de hielo cayendo + grieta radial helada) y **Rayo** (pilar crema en la *Tormenta* del Mago + estallidos de impacto, manteniendo los arcos dinámicos y el *Castigo Divino* rojo).'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          'Las **Raíces del Pantano** ahora brotan progresivamente desde el centro en `0.25s` (provisional procedural hasta renovar cuota de Nano Banana para la Lámina 2).'
        ]
      }
    ]
  },
  {
    version: 'v0.11.2',
    date: '2026-12-22',
    title: 'Visibilidad Nocturna de Balas-Dragón y Llamas de Ishamel',
    sections: [
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          'Las **balas-dragón** y el **camino continuo de fuego** de Ishamel ahora se dibujan por encima del velo nocturno (`0.86`, siempre debajo de los orbes enemigos `#F2506E`), con aleteo a `16` FPS y halo ígneo discreto en paleta oficial.',
          'El fuego de la estela ya no forma hogueras aisladas: ahora traza una cinta continua solapada que se **disipa progresivamente desde el inicio hacia el final**, dejando un rastro de **suelo carbonizado caliente** con brasas apagándose.'
        ]
      }
    ]
  },
  {
    version: 'v0.11.1',
    date: '2026-12-22',
    title: 'Arte Pixel-Art de Ishamel, Balas-Dragón y Quemado (5 Colores)',
    sections: [
      {
        kind: 'improved',
        label: 'ARTE',
        items: [
          'Nuevo sprite pixel-art animado de **Ishamel** (`30×37`, 3 frames de caminata a escala `2×`, pies alineados al héroe base) generado con Nano Banana y cuantizado estrictamente a los **5 colores oficiales** (`#252130`, `#2B3346`, `#57705D`, `#F3D7BF`, `#F2506E`).',
          'Nuevas animaciones pixel-art para las **balas-dragón de fuego** (`41×32`, 3 frames de aleteo, orientación derecha al disparar hacia la izquierda) y las **estelas de quemado en suelo** (`38×24`, 3 frames de llamas).'
        ]
      },
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          'Fijado el bloque de cejas y ojos de Ishamel al frame base para evitar parpadeo lateral durante la animación de caminata.'
        ]
      }
    ]
  },
  {
    version: 'v0.11.0',
    date: '2026-12-22',
    title: '4 Jefes Únicos de 2 Fases, Barra de Jefe y Foco de Invocaciones',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          '4 Jefes únicos con **2 Fases (`<50% HP`)** y ventanas vulnerables (`0.9–1.2s`) al terminar cada ataque: **El Vigía Abisal** (`04:00`), **El Coloso de Espinas** (`09:00`), **La Tejedora del Eclipse** (`14:00`) y **Heraldo de la Noche** (`18:30`, Jefe Final).',
          'Barra de vida fija del Jefe en el HUD superior con marcador visual de Fase `50%` y etiqueta `VULN` durante su pausa de castigo.',
          'Zonas telegrafiadas de salto sísmico y maldición (`≥ 0.75s` en `#F2506E`, siempre dejando sector libre `≥ 120°`, esquivables con Dash i-frames).',
          'Muerte de Jefe mejorada: micro *hit-stop* (`0.22s`), onda que borra todos los orbes/maldiciones, lluvia de gemas `#F3D7BF`, Cofre de Jefe y valle de respiro de `10s` (`-25%` spawn; `-35%` durante el duelo).'
        ]
      },
      {
        kind: 'fixed',
        label: 'BALANCE',
        items: [
          'Las invocaciones (**Espíritu Nocturno**, **Cría Dragón** y **Dagas Errantes**) ahora **priorizan al Jefe vivo** dentro de su rango.',
          'Suavizado `bossLevelScale` (`0.12 → 0.07`) para que subir de nivel no infle al Jefe en esponja, y `Eco Depredador` subido a **`+55%`** contra Jefes/Brutos (`+35%` vs enemigos con estado).'
        ]
      }
    ]
  },
  {
    version: 'v0.10.0',
    date: '2026-12-22',
    title: 'Dash Estilo Hades, 3 Familias, 13 Ramas, 52 Cartas y 18 Sinergias',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          'Dash táctico estilo *Hades* (`Espacio` / `Shift` / botón móvil `D`): `1` carga base, CD `4.5s` (tope duro `>= 2.4s`), `0.22s` de invulnerabilidad que no se cortan al disparar y ecos automáticos de Fuego, Escarcha y Rayo.',
          'Nuevas ramas universales (`10 → 13` ramas, `40 → 52` cartas, `12 → 18` sinergias) separadas en **3 familias (`weapon / elemental / summon`)**: **Progenie Dracónica** (*Huevo Dracónico → Dragón Ancestral*), **Lanzas del Vacío** (*Dagas Errantes → Cosecha Espectral*) y **Naturaleza** (*Semilla de Espinas → Selva Nocturna*).',
          '5 nuevos Tomos y Pactos de Jefe sin diluir Level-Up: **Tomo del Paso Espectral**, **Pacto de la Sombra Veloz**, **Tomo de la Doble Corona**, **Pacto de la Legión Hambrienta** y **Pacto del Crisol Elemental**.'
        ]
      },
      {
        kind: 'fixed',
        label: 'BALANCE Y CORRECCIONES',
        items: [
          'Proyectiles enemigos `+28%` más rápidos (`182–198 px/s`), cadencia `+15%` y director `0.19s` para premiar habilidad activa y práctica frente al modo automático.',
          'Corregido el escalado de **Quemadura (`Burn DoT`)** y **Chispa Viva (SMG)** con `Daño Elemental`, más pesos inteligentes por héroe en Cofre de Jefe (`Ishamel → Legión`, `Mago → Cataclismo`) y `+25%` daño de Fuego/Rayo contra enemigos enraizados.',
          'Las cartas de `INVOCACIONES` ahora escalan `+75%` daño total y las ramas elementales suman `+8% T1 / +6% T2 / +12% T3` (`+5%` prob. estado en T2a); estela base de Ishamel ajustada de `8` a `10`.'
        ]
      }
    ]
  },
  {
    version: 'v0.9.0',
    date: '2026-12-22',
    title: 'Personajes Jugables: Ishamel y Mago Errante (Ciclo de 4 Elementos)',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          'Selector de personajes en la pantalla inicial (`2 personajes × 4 armas = 8 combinaciones`), manteniendo intactas las pasivas de cada arma.',
          'Nueva Comandante Dracónica — **Ishamel** (*Aliento Dracónico*): sprite pixel-art en partida (pelirroja, 3 frames de caminata y capa de comandante) y retrato busto estilo *20 Minutes Till Dawn*. Sus disparos se convierten en dragones de fuego cuyo impacto y rebote cuentan 100 % como daño de bala, mientras toda la línea de fuego dejada en el suelo al volar y rebotar quema con 100 % Daño de Invocación (`MAX_FIRE_TRAIL_SEGMENTS = 72`, CD `0.35s` por enemigo).',
          'Pasiva renovada del **Mago Errante** (*Ciclo Elemental*): cada `4.5s` (con aviso visual de `0.7s` y sin repetir el elemento anterior) lanza al azar Llamaradas (Fuego), Lluvia de Escarcha (Hielo), Rayos rebotantes (Rayo) o **Raíces del Pantano (Naturaleza)** en verde salvia `#57705D` que inmovilizan enemigos comunes (`1.2s` + fatiga `2.5s`) y ralentizan Jefes (`0.6s`, CD `4.0s`).'
        ]
      }
    ]
  },
  {
    version: 'v0.8.1',
    date: '2026-12-22',
    title: 'Puntero Móvil Estilo Brawl Stars, Estabilidad Táctil y HUD Compacto',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          'Escenario gótico infinito 100 % plano y caminable en 360° (`gothic-ground-renderer.ts`, caché LRU de chunks `512×512 px` a 60–120 FPS en los 5 colores oficiales): santuario central con rosetón gótico en relieve y velas bajas, caminos de adoquines agrietados, columnas partidas acostadas, arcos colapsados, vitrales rotos, relieves penitentes, círculos arcanos, grietas demoníacas pulsantes y ruinas de scriptorium con grimorios abiertos y páginas sueltas temblando.',
          'Atmósfera nocturna viva: hierba y helechos mecidos en tiempo real por olas de viento, ceniza/esporas lentas en paralaje y micro-brasas sin ningún muro ni estructura que interfiera con el movimiento.',
          'Puntero direccional móvil proyectado en el suelo estilo Brawl Stars en la paleta oficial de 5 colores: cono dinámico sincronizado con la dispersión real (`spreadRad`) en Escopeta Ceniza y Subfusiles Tormenta, corredor perforante largo con marcas `>>` en Ballesta del Vacío, y línea de precisión con retícula en Revólver del Errante (cambia a carmesí `#F2506E` con As bajo la Manga).',
          'Visibilidad adaptativa del puntero móvil: nítido y de alcance completo al arrastrar el joystick derecho (con respuesta instantánea sin latencia), guía sutil al usar auto-apuntado y línea punteada salvia (`#57705D`) durante la recarga.'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          'Cristales de experiencia rediseñados en pixel-art 2× facetado (sin mixels, paleta oficial de 5 colores): esquirlas luminosas crema (`#F3D7BF`) con levitación y sombra en el suelo, cristales grandes con corazón carmesí (`#F2506E`) y destellos `✦`, Super-Gema reliquia con anillo pulsante, estela pixelada al magnetizarse y centelleo sutil visible incluso en la penumbra.',
          'Onda Incendiaria de la Escopeta Ceniza: ampliado el radio justo al borde visual (`108 px + radio del enemigo`), empuje inicial reforzado (`56 px`) y huracán de fuego activo mientras gira (`1.3 s` de empuje continuo `120 px/s` + quemadura a todo enemigo que intente cruzar las llamas).',
          'Vórtice Lunar de la Ballesta del Vacío: ahora invoca +1 agujero negro acumulable cada vez que te quedás sin balas (sin cooldown ni reemplazar los anteriores, pero nunca por recarga manual con balas restantes) y balanceado con Combo Táctico Anti-Bucle (duración `1.75s`, radio `80 px`, tracción gradual `55→105 px/s` con tope `115 px/s`, Jefes máx. `28 px/s` y Fatiga Gravitatoria tras `1.5s` → `1.4s` con `70%` menos tracción).',
          'Rayo en Cadena (`T1 Rayo`): ahora se activa cada 3 impactos reales de bala principal (CD interno `0.22s`) cayendo directamente sobre el enemigo impactado en lugar de activarse disparando al aire. Actualizada también la descripción de Llama Carmesí para reflejar activación al impactar.'
        ]
      },
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          'Corregido el freno de movimiento al recargar o hacer clic derecho con teclado y ratón (`FIXED-19`): `contextmenu` ya no borra `WASD`, `R`/`KeyR` recarga sin perder teclas retenidas, los clics liberan foco de botones y el botón táctil `R` responde en `touchstart` sin cancelar el joystick de movimiento.',
          'Bloqueado el desplazamiento, rebote y zoom del navegador móvil durante el combate activo (`dawn-arena-lock`, `position: fixed` y prevención de `touchmove`/gestos solo en partida), manteniendo el scroll normal dentro de Pausa, Códice y Level-Up.',
          'Corregida la barra de mejoras en el HUD izquierdo: ahora en móvil se compacta siempre en 1 sola fila fija (2 íconos recientes + píldora `+N`) y el espacio libre del HUD es 100% transparente al tacto para nunca bloquear el joystick de movimiento.'
        ]
      }
    ]
  },
  {
    version: 'v0.8.0',
    date: '2026-12-21',
    title: 'Pixel Art Fase 1 — Sprite Sheet Oficial (5 Colores)',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          'Sprite Sheet oficial pixel-art (`dawn-entities.png`, 5.4 KB, 29 frames, escala entera 2x sin mixels) con ciclos de caminata reales para personajes con piernas (Héroe 3 frames, Sombra, Cultista y Bruto) y vuelo/flotación con sombra dinámica para Ojo Errante, Jefe El Vigía Abisal, Cofre y Espíritu Nocturno.',
          'Animaciones de ataque únicas para cada enemigo (zarpazo carmesí de Sombra, báculo ritual elevado de Cultista, golpe pesado con polvo de Bruto, mirada dilatada de Ojo Errante y embestida con estela carmesí del Jefe).',
          '4 animaciones de recarga exclusivas en el Héroe (1 por arma): giro de tambor con casquillos en Revólver, quiebre de doble cañón con cartuchos en Escopeta, tensado de cuerda con virote carmesí en Ballesta y cambio de cargador con chispa eléctrica en Subfusiles.',
          '4 efectos visuales (VFX) pixel-art exclusivos en la paleta de 5 colores: Huracán de Fuego giratorio en Escopeta (Onda Incendiaria), Agujero Negro Cósmico con estrellas y planetas en Ballesta (Vórtice Lunar), Relámpago Divino desde el cielo en Subfusiles/Rayo (Chispa Viva) y Poder Demoníaco con sello ritual, Archidemonio 36×32, revólver en llamas y cometas infernales en Revólver (As bajo la Manga).',
          '62 íconos pixel-art 32×32 narrativos y detallados (`dawn-icons-32.png`, 11.2 KB, escala entera sin mixels): 10 emblemas de rama, las 40 mejoras (T1–T3) y las 12 combinaciones/sinergias integrados en cartas de Level-Up, Códice de Build/Árboles/Sinergias y HUD.',
          'Ilustraciones pixel-art dedicadas de las 4 armas principales en las tarjetas de selección de la pantalla de inicio.'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          'Ojos, runas de Jefe y sello del Cofre en `#F2506E` extraídos en capa emisiva 1:1 para brillar sobre la penumbra nocturna con alineación exacta por píxel.',
          'Variantes de golpe (`flash` crema) y congelamiento (`chill` escarcha) pre-horneadas al cargar la hoja (`willReadFrequently`) para eliminar tirones al elegir mejoras.'
        ]
      },
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          'Eliminada la caída/tirón de FPS al elegir cartas (pre-horneado de sprites sin readbacks GPU en combate, Códice lazy con computed() y tolerancia VSync 60Hz sin frames salteados).',
          'Corregido el marcador de FPS (`F3`): ahora bloquea el buscador del navegador, mide únicamente frames realmente pintados y actualiza cada 500ms.'
        ]
      }
    ]
  },
  {
    version: 'v0.7.0',
    date: '2026-12-21',
    title: 'Notas de Parche e Iconografía Unificada',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          'Visor de Notas de Parche accesible desde la pantalla de inicio y el menú de Pausa.',
          'Sistema de íconos pixel-art SVG estandarizados estrictamente en la paleta de 5 colores (#252130, #2B3346, #57705D, #F3D7BF, #F2506E).'
        ]
      },
      {
        kind: 'improved',
        label: 'MEJORADO',
        items: [
          'Eliminados los emojis nativos del sistema operativo (corazones, libro, engranaje, calavera y flechas) para lograr una estética 100% uniforme en PC, Android e iOS.'
        ]
      }
    ]
  },
  {
    version: 'v0.6.1',
    date: '2026-12-21',
    title: 'Estabilidad de Teclas y Controles en Modales',
    sections: [
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          'Corregidas 7 situaciones borde donde teclas de movimiento (WASD/Flechas) podían quedar trabadas al abrir o cerrar Level-Up y Cofres (Shift, CapsLock, Meta y click derecho sobre modales).',
          'Ignorado auto-repeat del teclado en R, 1–4, ESC, P y F para no gastar rerolls ni saltar cartas consecutivas.',
          'Mantener click izquierdo al elegir una mejora por teclado [1–4] ahora reanuda el disparo inmediatamente.',
          'Limpieza inmediata de joysticks táctiles al aparecer un modal y soporte de teclado numérico (Numpad 1–4).'
        ]
      }
    ]
  },
  {
    version: 'v0.6.0',
    date: '2026-12-18',
    title: 'Builds Orgánicas, Ramas de Intercambio y Tomos de Jefe',
    badge: 'BALANCE',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          'Sorteo orgánico con probabilidad ponderada en Level-Up (más chances de ver continuaciones T2/T3 y sinergias conectadas a tu build sin garantizar el 100%).',
          '2 ramas nuevas de estadísticas con intercambio: Pacto de Cristal (Glass Cannon) y Sobremarcha (cadencia, rebotes y salvas cortas), sumando 10 ramas y 12 sinergias.',
          'Cofre de Jefe rediseñado con 3 recompensas elegibles: Tomos Directos, Tomos Tácticos (Estratega 4 cartas, Relojero, Imán Abisal, Bastión) y Pactos Malditos de alto riesgo/habilidad.'
        ]
      },
      {
        kind: 'improved',
        label: 'BALANCE',
        items: [
          'Cadencia de Jefes calibrada a 4 hitos en 20 min (04:00, 08:00, 12:00 y 16:00) y pisos seguros obligatorios para que ningún castigo trabe tu arma.'
        ]
      }
    ]
  },
  {
    version: 'v0.5.1',
    date: '2026-12-18',
    title: 'Optimización de FPS al Acumular Mejoras',
    badge: 'FPS',
    sections: [
      {
        kind: 'improved',
        label: 'RENDIMIENTO',
        items: [
          'Memoización del códice y chips del HUD (0 reconstrucciones por segundo durante el combate) y activación de ChangeDetection OnPush.',
          'Batcheo de proyectiles en Canvas 2D (máx. 3 strokes por color), tope de 160 balas activas priorizando disparos principales y números flotantes sin fallback emoji.'
        ]
      },
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          'Eliminada la caída artificial del medidor de FPS justo al salir de la pantalla de Level-Up.'
        ]
      }
    ]
  },
  {
    version: 'v0.5.0',
    date: '2026-12-18',
    title: 'Reloj Exacto 60 Hz, Curva de XP y Super-Gema',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          'Super-Gema concentrada (carmesí/crema) al llegar a 95 cristales en el suelo, evitando regalar XP directo al bolsillo.'
        ]
      },
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          'Reloj migrado a paso fijo de 60 Hz: 1 segundo real equivale siempre a 1 segundo de partida entre 10 y 144 FPS.',
          'Curva de XP recalibrada en dos tramos para cerrar 20 min alrededor de Nivel 25–28 en lugar de Nivel 53.'
        ]
      }
    ]
  },
  {
    version: 'v0.4.0',
    date: '2026-12-17',
    title: 'Armas con Pasivas, Códice y Combate Justo',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          'Pasivas únicas activas desde el segundo 0 en Revólver, Escopeta, Ballesta y Subfusiles.',
          'Códice interactivo "MI BUILD Y RAMAS" en inicio y pausa, guardia anti-misclick de 400ms y reglas anti-sopa de balas con telegrafiados claros.'
        ]
      },
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
          'Corregida la recarga infinita del Escudo Sagrado con Fortaleza Espectral, la reubicación de monstruos al caminar sin parar y el pulso mareante de la luz al disparar.'
        ]
      }
    ]
  },
  {
    version: 'v0.3.0',
    date: '2026-12-17',
    title: 'Controles Táctiles Móviles y Orientación',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          'Joysticks virtuales en modo Flotante, Fijo y Propio (editor visual drag & drop), inversión de lados y modo Horizontal/Vertical con giro automático o manual.'
        ]
      }
    ]
  }
];
