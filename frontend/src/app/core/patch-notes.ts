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
    date: '2026-12-21',
    title: 'Notas de Parche e Iconografía Unificada',
    badge: 'ACTUAL',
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
