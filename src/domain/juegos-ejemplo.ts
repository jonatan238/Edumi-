/**
 * Un juego de ejemplo por cada tipo, en inglés y con el tema Present Perfect / pasado.
 * Sirve para que la docente vea cómo se juega antes de cargar los propios. Las explicaciones van en español.
 */

export const EJEMPLO_PREFIJO = "Ejemplo · ";

export interface ExampleGame {
  gameType: string;
  name: string;
  /** Campos del formulario de cada pregunta (mismas claves que QUESTION_SPECS). */
  items: Record<string, string>[];
}

export const EJEMPLOS: ExampleGame[] = [
  {
    gameType: "trivia",
    name: "Ejemplo · Trivia: Present Perfect",
    items: [
      { enunciado: "She ___ in Paris since 2019.", respuesta_correcta: "has lived", opciones_incorrectas: "lived\nhave lived\nhas living", explicacion: "Present Perfect con «since»: algo que empezó en el pasado y sigue." },
      { enunciado: "We ___ dinner when the guests arrived.", respuesta_correcta: "were having", opciones_incorrectas: "have had\nhad\nare having", explicacion: "Past Continuous para una acción en progreso cuando llegó otra (Past Simple)." },
      { enunciado: "Look! It ___ outside.", respuesta_correcta: "is raining", opciones_incorrectas: "rains\nrained\nraining", explicacion: "Present Continuous para algo que pasa ahora mismo." },
    ],
  },
  {
    gameType: "verdadero_falso",
    name: "Ejemplo · Verdadero o falso: experiencias",
    items: [
      { texto: "I have never been to Japan.", valor: "verdadero", explicacion: "«Never» con Present Perfect habla de experiencias sin fecha." },
      { texto: "Yesterday I have seen my friend.", valor: "falso", explicacion: "Con «yesterday» se usa Past Simple: «Yesterday I saw my friend»." },
      { texto: "They have finished their homework already.", valor: "verdadero", explicacion: "«Already» va con Present Perfect para algo ya terminado." },
    ],
  },
  {
    gameType: "completar_espacios",
    name: "Ejemplo · Completar espacios: Present Perfect",
    items: [
      { texto: "She [has lived] in Paris since 2019.", explicacion: "have/has + participio pasado." },
      { texto: "They [have finished] their project already.", explicacion: "«Already» con Present Perfect." },
      { texto: "I [have never eaten] sushi.", explicacion: "«Never» antes del participio." },
    ],
  },
  {
    gameType: "detectar_errores",
    name: "Ejemplo · Detectar errores: tiempos verbales",
    items: [
      { texto: "He has gone to school.", version_error: "He has went to school.", explicacion: "El participio de «go» es «gone», no «went»." },
      { texto: "We have lived here for five years.", version_error: "We have lived here since five years.", explicacion: "Con duración se usa «for»; «since» va con un punto en el tiempo." },
      { texto: "I have visited Spain twice.", version_error: "I have visit Spain twice.", explicacion: "Después de «have» va el participio: «visited»." },
    ],
  },
  {
    gameType: "ordenar_oraciones",
    name: "Ejemplo · Ordenar oraciones",
    items: [
      { texto: "I have never seen such a beautiful sunset." },
      { texto: "She has just finished her homework." },
      { texto: "Have you ever tried Thai food?" },
    ],
  },
  {
    gameType: "memory",
    name: "Ejemplo · Memory: verbos irregulares",
    items: [
      { elemento_a: "go", elemento_b: "gone" },
      { elemento_a: "see", elemento_b: "seen" },
      { elemento_a: "write", elemento_b: "written" },
      { elemento_a: "eat", elemento_b: "eaten" },
    ],
  },
  {
    gameType: "ahorcado",
    name: "Ejemplo · Ahorcado: palabras del tema",
    items: [
      { texto: "EXPERIENCE", pista: "something you have done before", traduccion: "experiencia" },
      { texto: "ALREADY", pista: "before now, in positive sentences", traduccion: "ya" },
      { texto: "NEVER", pista: "not ever", traduccion: "nunca" },
    ],
  },
  {
    gameType: "taboo",
    name: "Ejemplo · Taboo: vocabulario de viajes",
    items: [
      { texto: "AIRPORT", terminos_prohibidos: "plane, flight, terminal, travel" },
      { texto: "HOLIDAY", terminos_prohibidos: "vacation, trip, summer, relax" },
      { texto: "PASSPORT", terminos_prohibidos: "book, travel, country, document" },
    ],
  },
  {
    gameType: "jeopardy",
    name: "Ejemplo · Jeopardy: pasado y Present Perfect",
    items: [
      { categoria: "Past Simple", enunciado: "Yesterday I ___ a movie.", respuesta_correcta: "watched", explicacion: "«Yesterday» pide Past Simple." },
      { categoria: "Past Simple", enunciado: "They ___ to the park last Sunday.", respuesta_correcta: "went", explicacion: "«Went» es el pasado irregular de «go»." },
      { categoria: "Present Perfect", enunciado: "I ___ my keys. I can't find them.", respuesta_correcta: "have lost", explicacion: "Un resultado que sigue hoy: no encuentro las llaves." },
      { categoria: "Present Perfect", enunciado: "___ you ever been to Mexico?", respuesta_correcta: "Have", explicacion: "Preguntas de experiencia: «Have you ever...?»" },
      { categoria: "Vocabulary", enunciado: "The opposite of «early» is...", respuesta_correcta: "late", explicacion: "Antónimos." },
      { categoria: "Vocabulary", enunciado: "Another word for «big» is...", respuesta_correcta: "large", explicacion: "Sinónimos." },
    ],
  },
  {
    gameType: "unir",
    name: "Ejemplo · Unir con flechas: vocabulario de la casa",
    items: [
      { elemento_a: "kitchen", elemento_b: "cocina" },
      { elemento_a: "bedroom", elemento_b: "dormitorio" },
      { elemento_a: "bathroom", elemento_b: "baño" },
      { elemento_a: "garden", elemento_b: "jardín" },
      { elemento_a: "living room", elemento_b: "sala de estar" },
      { elemento_a: "garage", elemento_b: "garaje" },
    ],
  },
];
