/** Frase exacta que la docente escribe para borrar todos los datos. Debe coincidir con `erase.rs`. */
export const FRASE_BORRADO = "BORRAR TODO";

/** ¿El texto escrito confirma el borrado? Ignora espacios alrededor, nada más. */
export function confirmaBorrado(texto: string): boolean {
  return texto.trim() === FRASE_BORRADO;
}
