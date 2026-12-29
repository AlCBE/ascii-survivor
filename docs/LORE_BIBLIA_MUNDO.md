# LORE_BIBLIA_MUNDO.md — Biblia Narrativa de *ASCII SURVIVOR* (Ciudad de **Ocaso**)

> **Principios de Escritura (FromSoftware · Team Cherry · The Game Kitchen · Valve):**
> 1. **La historia NO copia la UI:** los `20:00` de la partida son una convención jugable (cuándo cede la marea de la noche), **no** un hechizo de "veinte campanadas".
> 2. **Cero protagonistas de cartón:** casi nadie entra a **Ocaso** para "salvar el mundo". Inspirados en *Deadlock* (ej. *Drifter*, *Seven*, *Lady Geist*), *Hollow Knight* (*Quirrel*, *Zote*, *Cloth*) y *Dark Souls* (*Patches*, *Logan*, *Eileen*), cada personaje tiene un **motivo propio, imperfecto, egoísta, obsesivo o simplemente divertido**.
> 3. **Sin orígenes repetidos ("el herrero mágico"):** cada arma llega al juego por una vía distinta — apostada, robada, rescatada de un desagüe, improvisada en un taller clandestino, heredada por error.
> 4. **Verdad cerrada, superficie misteriosa:** este documento contiene el marco completo **sin agujeros argumentales**; dentro del juego solo se dejan asomar fragmentos (cartas del tarot, descripciones cortas de armas, epitafios, restos del mapa).

---

## 1. Qué Hace Funcionar la Escritura de Estos Estudios

| Estudio / Referente | Técnica narrativa que aplicamos aquí |
|---|---|
| **Valve** (*Deadlock · TF2 · Dota 2*) | **Deseos personales concretos y voz propia.** A uno le divierte la cacería; otro solo quiere cobrar un favor; otro quiere demostrar que un muerto se equivocaba. Dos personajes en la misma sala **no necesariamente se caen bien ni coinciden en qué está pasando**. |
| **Team Cherry** (*Hollow Knight*) | **Una tragedia silenciosa de consecuencias.** El desastre no lo causó un villano riendo en una torre: nació de un **pacto pragmático** que salió mal y que nadie sabe (ni quiere) deshacer del todo. |
| **FromSoftware** (*Dark Souls · Bloodborne*) | **Arqueología por objetos y sesgo.** Ninguna descripción es una enciclopedia neutra: cada arma, tomo o enemigo cuenta **la versión parcial de alguien**. El jugador arma el mapa mental. |
| **The Game Kitchen** (*Blasphemous*) | **Peso sensorial y sobriedad.** Palabras de carne y hueso: *sal, brea, pólvora húmeda, póliza, vidrio, hueso, deuda, lodo, alambre*. Sin adjetivos vacíos. |
| **Gene Wolfe & Thomas Ligotti** | **Desconfianza en el "final feliz".** Cuando se rompe la oscuridad, el mundo no necesariamente "se cura": simplemente vuelve a ser visible lo que la noche tapaba. |

---

## 2. La Verdad Completa del Mundo: **Ocaso**

### Qué fue Ocaso antes de la noche
**Ocaso** nunca fue un reino sagrado ni una capital épica: era una **ciudad portuaria y minera construida sobre una hondonada de sal y fango**. Se hizo rica comerciando dos cosas: **pólvora seca** y **vidrio óptico** (lentes, faroles, telescopios). Su gente era práctica, supersticiosa y adeudada hasta el cuello.

Años atrás, el **Consorcio de la Ciudad** tuvo un problema: las galerías bajo la hondonada empezaron a supurar algo frío que apagaba las calderas y enloquecía a los vigilantes. En lugar de evacuar (y perder dinero, tierras y estatus), **el Consorcio firmó un trato con intermediarios de fuera — entre ellos *La Tejedora*** — para **cubrir el cielo con un manto permanente de penumbra** que adormeciera lo que subía del subsuelo.

### Qué pasó realmente (el origen sin cliché)
El trato funcionó… **demasiado bien y solo para los ricos de arriba.**
- La noche se volvió densa, pesada y **económica**: la gente que no pudo pagar el éxodo se quedó atrapada aprendiendo a vivir entre linternas.
- Las cosas que duermen en el fango no murieron: **aprendieron a cazar la luz barata**.
- El **Consorcio** se evaporó hace años (nadie sabe si huyeron o si terminaron tragados por la propia deuda).
- Hoy **Ocaso** es una **ciudad abierta y peligrosa** donde ya no hay ley ni rey: solo **ruinas aprovechables, reliquias raras, criaturas territoriales y gente que decidió entrar ahí por razones muy distintas**.

### Por qué existen la partida, las gemas y los tomos
- **La linterna** no es un artefacto divino: es **tu permiso de no morir a ciegas**. Cuando la marea nocturna afloja, puedes salir vivo con lo que sacaste (en gameplay: `VICTORY` al sobrevivir el tramo).
- **Las Gemas (`#F3D7BF`)** son **Astillas de Cal / Fósforo de Vigilia**: residuos brillantes que sueltan los infectados y las carcasas al romperse; alimentan tu lámpara y avivan el pulso de combate (XP/niveles).
- **Los Cofres y Tomos** son **cuadernos de campo, actas de contrabando y manuales prohibidos** que los jefes custodian o se negaron a soltar.

### El Misterio Abierto (crecimiento infinito sin agujeros)
Hay **una sola pregunta** que nadie en Ocaso responde igual:
> **¿Qué vio exactamente la ciudad allá abajo antes de pagar por cubrir el cielo — y quién dejó la primera linterna encendida cada vez que el fango vuelve a bajar?**

Ese hueco es **deliberado**:
- Permite meter **20, 30 o 50 personajes** de cualquier tono (*cazadores, apostadores, burócratas rotos, desertores, curiosos, criaturas que disfrutan la matanza, médicos sin licencia*) sin forzar que todos sean "paladines contra la oscuridad".
- Permite crear **nuevos mapas y jefes** en otros barrios de Ocaso (los muelles de brea, las minas de sal, la torre óptica, el tren parado) sin contradecir jamás el origen.
- Mantiene **coherencia cerrada**: no hay magia de relojes ni profecías huecas.

---

## 3. Las 6 Zonas del Mapa (Ocaso Viva)

| Bioma en código | Qué es en Ocaso |
|---|---|
| `sanctuary` | **La Plaza del Último Farol:** el único cruce donde el piso sigue seco y los transeúntes dejan marcas de tiza antes de entrar. |
| `cathedral_ruins` | **La Antigua Casa de Cambio / Nave de Piedra:** antes rezaban, después firmaban pagarés; hoy solo queda eco y vidrio roto. |
| `arcane_circle` | **El Patio de Pruebas:** suelo marcado con yeso y quemaduras por académicos que se pelearon a muerte por ver quién tenía razón. |
| `demonic_rift` | **El Socavón:** una brecha en la tierra donde la penumbra se espesa y salen cosas que **no** nacieron en Ocaso. |
| `library_wreck` | **El Depósito de Actas:** archivos empapados y libros saqueados donde aún hay recetas, patentes y nombres tachados. |
| `forest_graveyard` | **Las Fosas de la Muralla:** tierra removida donde nadie ya marca quién era soldado y quién era cobrador. |

---

## 4. Los 3 Arcanos Actuales (Motivaciones Estilo *Deadlock / Souls*)

*(Las Cartas de Tarot son un catálogo callejero de retratos y supersticiones que circula en Ocaso: *"las Cartas del Fango"*. No son profecías — son fichas de reputación con las que la gente reconoce a los locos que cruzan el Socavón).*

### I · **EL TERCIO** — *Mago Errante* (`MAG`)
- **Qué quiere de verdad:** **Rencor académico y curiosidad.**
- **Personalidad:** Seco, sarcástico, indiferente a la tragedia ajena. No vino a rescatar Ocaso — **ni siquiera le cae bien la ciudad**.
- **Historia (reverso de carta):**
  > Lo expulsaron de las cátedras cuando afirmó que un solo cráneo podía sostener las cuatro corrientes sin partirse en dos. Los catedráticos llevan décadas muertos y Ocaso se está hundiendo, pero **él sigue aquí por un motivo mucho más mezquino**: el Patio de Pruebas está vacío, nadie lo molesta y aún le falta comprobar si tenía razón.
- **Cita en el frente:** *"Si el mundo quería salvarse, debería haber estudiado mejor."*
- **Fortaleza / Carga:** Domina los cuatro ciclos / *No elige qué corriente le obedece en cada instante.*

### II · **LA CABO** — *Ishamel* (`ISH`, estrictamente humana)
- **Qué quiere de verdad:** **Orgullo terco y negarse a ceder el paso.**
- **Personalidad:** Impaciente, lúcida, ácida, con sentido práctico militar. Se parece más a una oficial pragmática con mal genio que a una heroína llorando a sus muertos.
- **Historia (reverso de carta):**
  > Cuando la compañía se quemó en el muro exterior, la orden oficial era replegarse. Ishamel leyó el papel, lo usó para encender un cigarro y **robó el tubo de humo dracónico del depósito** porque pegaba más fuerte que la pólvora de reglamento. No busca venganza ni gloria: simplemente **le saca de quicio dejar el terreno limpio para cosas que no saben ni marchar en fila**.
- **Cita en el frente:** *"El fuego no me obedece. Yo tampoco a él. Nos entendemos."*
- **Fortaleza / Carga:** Convierte la pólvora en brasa viva / *Su carga es inestable y solo deja rastro cuando le da la gana (35%).*

### III · **EL CONTRATO** — *Aurel & Véspera* (`VOT`)
- **Qué quiere de verdad:** **Dos intereses opuestos atados a la misma correa.**
  - **Véspera (Demonio):** Vino por **diversión y un pagaré viejo**. Le parece un espectáculo fascinante ver a Ocaso caer en cámara lenta; pelea porque le aburre mirar y porque le encanta cobrar intereses. *(Vibra tipo *Drifter*: disfruta la oportunidad porque puede y le gusta).*
  - **Aurel (Ángel):** **Cínica, reservada, desertores por decisión propia.** Estaba encargada de vigilar la brecha desde fuera y **dejó de mandar informes hace meses**. Nadie —ni siquiera Véspera— tiene claro si quiere impedir que el manto caiga o si simplemente descubrió que el cielo allá afuera es peor.
- **Historia (reverso de carta):**
  > Deberían haber terminado matándose hace mucho, pero un sello de deuda las obligó a compartir turno. **No se relevan por nobleza:** se relevan porque compartir la cabeza más de unos segundos agota la paciencia de cualquiera. Hasta que la situación se pone tan absurda que ambas coinciden en lo único que las une: *despejar 180 grados alrededor.*
- **Cita en el frente:** *"No somos amigas. Pero la fila de enfrente sí me molesta más."*
- **Fortaleza / Carga:** Dúo letal en 180° / *Quedarse demasiado tiempo al frente agota el temple de la luz (viñeta crema tras 7.5s).*

---

## 5. Las 4 Armas (4 Orígenes Totalmente Distintos — Cero Cliché)

| Arma | Cómo apareció realmente | Descripción breve (tono *Souls / Deadlock*) |
|---|---|---|
| **Revólver del Errante** | **Ganado en una partida de cartas** a un mensajero que jamás volvió por su abrigo. | *"Tambor de seis, cuatro muescas limadas en la madera y un muelle flojo. En la cuarta recarga golpea con más fuerza de la que debería; el dueño actual nunca lo llevó a arreglar por pura conveniencia."* |
| **Escopeta Ceniza** | **Tubería de caldera recortada** por un retén en las minas de sal cuando se quedaron sin fusiles. | *"Nadie la diseñó para disparar fuego. El cañón tragó tanto hollín y aceite rancio que ya no sabe enfriarse: cada vez que se cierra, escupe lo que se quedó pegado."* |
| **Ballesta del Vacío** | **Sacada de una cisterna inundada** bajo el viejo observatorio óptico de Ocaso. | *"La cuerda no es cáñamo ni acero: es el tendón de algo que quedó atrapado entre las lentes. Cuando el virote cruza el aire, el vacío detrás intenta cerrarse a la fuerza."* |
| **Subfusiles Tormenta** | **Prototipos confiscados en un sótano** a un mecánico clandestino que conectó gatillos a un pararrayos. | *"Ilegales, ruidosos y mal aislados. A veces saltan chispas en los dedos del tirador, pero en los callejones de Ocaso nadie pregunta por el manual de seguridad."* |

---

## 6. Los 4 Jefes (Individuos con Agenda, No "Jefes Malvados")

*(Epitafio de 1 línea opcional al caer)*

1. **`04:00` — EL VIGÍA ABISAL**
   - *Quién es:* Un **antiguo inspector de faroles** que nunca recibió la orden de relevo cuando el Consorcio huyó. Sigue aplicando las normas nocturnas a tiro limpio: **toda luz sin sello es infracción**.
   - *Epitafio:* `"Turno cerrado. Nadie vino a firmarle el papel."`

2. **`09:00` — EL COLOSO DE ESPINAS**
   - *Quién es:* Un **vertedero vivo de raíces y hierro** que creció sobre las fosas de la muralla. No odia a la humanidad: **solo está harto de que los saqueadores remuevan la tierra.**
   - *Epitafio:* `"Por primera vez en años, nadie cava."`

3. **`14:00` — LA TEJEDORA DEL ECLIPSE**
   - *Quién es:* **La negociante / prestamista** que vendió el manto de penumbra al Consorcio. Cobra por mantener el cielo cerrado — y te quiere muerto **antes de que le arruines el negocio rompiendo la mercancía.**
   - *Epitafio:* `"La deuda sigue abierta. Solo murió el cobrador."`

4. **`18:30` — HERALDO DE LA NOCHE**
   - *Quién es:* **El único que vio lo que hay detrás del alba.** No obedece a la Tejedora ni a la ciudad: se queda ahí porque **cree honestamente que ver Ocaso bajo el sol sería peor que quedarse a oscuras** — y disfruta poniendo a prueba a quien insiste en subir.
   - *Epitafio:* `"Si tanto querías ver la mañana, ojalá te guste."`

---

## 7. Los 4 Enemigos Comunes (Ecosistema Real de Ocaso)
- **`shadow` (Sombra del Fango):** Restos deshilachados que reptan fuera de las galerías cuando notan calor o ruido.
- **`eyebat` (Ojo de Lente):** Criatura nacida en el observatorio arruinado; se siente atraída por los faroles encendidos.
- **`cultist` (Acreedor / Testigo):** Gente que aún cree que el acuerdo de la Tejedora fue una bendición — y te dispara porque *"no pagaste la cuota"*.
- **`brute` (Armadura Vacía):** Viejo traje de carga / coraza minera que sigue caminando por inercia cuando algo frío se le mete dentro.

---

## 8. Regla de Crecimiento para 20+ Héroes, Armas, Enemigos y Jefes

Para escalar sin crear agujeros ni clichés repetitivos:
- **Todo personaje nuevo** se responde con 3 preguntas (estilo *Valve*):
  1. *¿Qué quiere que NO sea "salvar la ciudad"?* (deuda, aburrimiento, ego, venganza ridícula, fuga, ciencia, negocio, placer).
  2. *¿Qué opina sobre Ocaso y los otros?* (desprecio, fascinación, costumbre, negocio, indiferencia).
  3. *¿Qué defecto lo hace humano/memorable?* (avaro, rencoroso, impaciente, mentiroso, temerario).
- **Todo arma nueva** tiene un origen distinto: *saqueada, reciclada, experimental, religiosa, comercial, orgánica, maldita, deportiva, perdida o defectuosa*.
- **Cero anclaje al reloj de `20:00`:** el lore habla de *mareas, turnos, contratos, socavones y callejones*, jamás de "veinte minutos mágicos".
- **La Carta `0` (reservada):** libre para un personaje secreto (alguien que *sí* sabe qué firmó el Consorcio en la página arrancada).
- **Jefes futuros y nuevos mapas:** cada barrio nuevo de Ocaso (*Muelles de Brea*, *Minas de Sal*, *Torre Óptica*) puede tener sus propios "residentes con agenda" sin tocar el canon base.

---

## 9. Próximo Paso Concreto

1. Validar si **Ocaso** y estas motivaciones (*Tercio / Cabo / Contrato*, **Tejedora como negociante**, **Heraldo como testigo escéptico**) te calzan.
2. **Fase 1 en UI:** construir la **Carta de Tarot detallada con giro 3D** en el selector (usando estas frases y lore en `catalog.ts`, CSS + SVG 5 colores).
3. **Fase 2 mínima in-game:** epitafio de 1 línea bajo `JEFE DERROTADO` + nota corta de origen en cada arma.
