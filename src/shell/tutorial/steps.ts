import type { PageId } from "../routes";

export interface TutorialStep {
  page: PageId;
  /** Valor de data-tutorial del elemento a iluminar. Sin valor, el paso es solo texto. */
  target?: string;
  title: string;
  text: string;
}

/**
 * Tutorial guiado: explica para qué sirve cada botón y cómo se agrega algo.
 * No crea datos reales: el usuario solo recorre las pantallas.
 */
export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    page: "inicio",
    title: "Bienvenida a Inicio",
    text: "Acá ves un resumen: tus próximas clases, tareas pendientes y accesos rápidos. Usá «Siguiente» para recorrer cada sección.",
  },
  {
    page: "inicio",
    target: "nav-barra",
    title: "La barra de arriba",
    text: "Cada ícono lleva a una sección. Pasá el mouse para ver su nombre. El que está resaltado es donde estás ahora.",
  },
  {
    page: "inicio",
    target: "inicio-accesos",
    title: "Accesos rápidos",
    text: "Son atajos a lo que más usás, como la Ruleta o la Trivia, para empezar una actividad en un clic.",
  },
  {
    page: "cursos",
    target: "cursos-nuevo",
    title: "Crear un curso",
    text: "Tocá «Nuevo curso». Se crea uno que después podés editar desde su ficha, con el botón Editar.",
  },
  {
    page: "cursos",
    target: "cursos-lista",
    title: "Tus cursos",
    text: "Cada curso de esta lista tiene sus alumnos y sus unidades. Tocá uno para abrir su ficha.",
  },
  {
    page: "planificador",
    target: "plan-nuevo-evento",
    title: "Agregar un evento",
    text: "«Nuevo evento» sirve para agendar una clase, una entrega o un examen. También podés tocar un día del calendario.",
  },
  {
    page: "planificador",
    target: "plan-calendario",
    title: "El mes completo",
    text: "Cada día muestra sus eventos. Tocá un evento para editarlo.",
  },
  {
    page: "planificador",
    target: "plan-nueva",
    title: "Planificar una clase",
    text: "Una planificación es el plan de una clase: objetivos, contenidos y actividades con su tiempo. Se crea con «Nueva planificación».",
  },
  {
    page: "planificador",
    target: "plan-plantillas",
    title: "Plantillas",
    text: "Podés guardar una planificación como plantilla y reusarla en otras clases, sin empezar de cero.",
  },
];
