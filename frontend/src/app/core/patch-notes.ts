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
    date: '2026-12-22',
    title: 'Puntero Móvil Estilo Brawl Stars, Estabilidad Táctil y HUD Compacto',
    badge: 'ACTUAL',
    sections: [
      {
        kind: 'added',
        label: 'NUEVO',
        items: [
          'Puntero direccional móvil estilo Brawl Stars con láminas ornamentales **Demon Tribal** y **Angel / Divine Tribal** en la paleta oficial de 5 colores (`dawn-aim-guides.png`), renderizado con opacidad sutil y calibrado en vivo a la hitbox física real del disparo (`spreadRad`, `bulletRadius` y `projectilesPerShot`).',
          'Alineación dinámica Demon / Angel según el arma y tu build: Revólver (cambia al círculo ritual *Occult Seal* en As bajo la Manga) y Escopeta usan **Demon Tribal**; Subfusiles Tormenta y Ballesta del Vacío usan **Angel Tribal**, y se corrompen automáticamente a **Demon Tribal** si firmás un Pacto Maldito de Jefe, Corazón de Cristal o Corazón Oscuro.'
        ]
      },
      {
        kind: 'fixed',
        label: 'CORREGIDO',
        items: [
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
