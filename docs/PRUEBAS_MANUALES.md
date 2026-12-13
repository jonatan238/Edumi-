# Pruebas manuales de la app instalada

Estas pruebas no se pueden automatizar: dependen de ventanas nativas, monitores y del instalador. Marcá cada una y anotá lo que pasó si falla.

Antes de empezar: instalá la versión a probar, abrí Edumi y revisá Configuración > Datos y papelera > Registro de errores si algo sale mal.

## Ventana

- [ ] Edumi abre en pantalla completa, sin barra gris de Windows.
- [ ] La burbuja arriba a la derecha tiene minimizar, pantalla completa y cerrar. Cada botón hace lo que dice.
- [ ] La barra de navegación ocupa todo el ancho excepto la burbuja, y los botones responden.
- [ ] F11 alterna pantalla completa.
- [ ] Al cerrar la ventana principal se crea un respaldo automático (Configuración > Datos y papelera).

## Proyector

- [ ] Modo clase > elegir el monitor del proyector > «Abrir en proyector». Se abre la ventana del proyector en ese monitor, en pantalla completa.
- [ ] La ventana del proyector muestra la pregunta (no se queda en blanco) y no muestra la respuesta correcta.
- [ ] Mientras el proyector está abierto, la ventana docente sigue respondiendo (navegar, puntajes, cronómetro).
- [ ] Revelar la respuesta la muestra en el proyector.
- [ ] Cerrar el proyector desde Modo clase lo cierra, y desde su propia ventana también.

## Cronómetro

- [ ] Con «Sin límite de tiempo», «Iniciar» arranca el cronómetro, que cuenta hacia arriba. «Pausar» lo detiene.
- [ ] Con un tiempo fijo, cuenta hacia abajo y «+10 s» suma diez segundos.
- [ ] El proyector muestra el mismo tiempo que la ventana docente.

## Ruleta

- [ ] Girar elige un alumno y lo marca como salido.
- [ ] «Pantalla grande» abre la rueda a pantalla completa, con el nombre seleccionado y el botón «¡GIRAR!».
- [ ] Esc cierra la pantalla grande.
- [ ] Con un solo alumno en el curso, la rueda se dibuja completa.

## Juegos

- [ ] Crear un juego de cada tipo con al menos dos preguntas y jugarlo en Modo clase.
- [ ] Memory, ahorcado, ordenar oraciones, detectar errores, taboo y jeopardy se pueden terminar sin errores.

## Planificador

- [ ] El calendario muestra todos los días del mes y se puede cambiar de mes.
- [ ] Tocar un día crea un evento; tocar un evento lo edita.
- [ ] «Exportar DOCX» guarda un Word que se abre con los datos de la planificación.
- [ ] «Guardar como plantilla» y luego «Plantillas > Usar» crean una planificación nueva con la misma estructura.

## Material y Traductorado

- [ ] En Material, «Exportar DOCX» guarda la hoja de ejercicios que se ve en pantalla.
- [ ] En Traductorado > Comparador, las palabras que difieren se marcan en rosa (A) y azul (B).

## Datos de ejemplo y primeros pasos

- [ ] En una base vacía, Inicio muestra «Primeros pasos» con los cuatro pasos sin marcar.
- [ ] Configuración > Datos de ejemplo > «Cargar datos de ejemplo» agrega un curso con alumnos, una planificación y un evento. Los pasos correspondientes se marcan.
- [ ] «Quitar datos de ejemplo» los manda a la papelera.
- [ ] El botón de ocultar primeros pasos los quita y no vuelven al reiniciar.

## Atajos

- [ ] `?` abre la ayuda de atajos desde cualquier pantalla, salvo cuando se escribe en un campo.
- [ ] Ctrl+K abre la búsqueda y Esc la cierra.

## Actualizaciones

- [ ] Con la versión anterior instalada, Configuración > Actualizaciones encuentra la versión nueva.
- [ ] El botón rápido de la barra también la encuentra, y un clic la instala.
- [ ] Después de instalar, la app abre con la versión nueva y Configuración muestra ese número.

## Registro de errores

- [ ] Configuración > Registro de errores abre `registro.log` en el explorador o en el visor de texto.

## Actualizaciones (instalada, con una versión nueva publicada)

- [ ] Al abrir Edumi, el aviso aparece abajo a la derecha con la versión nueva. No se instala nada sin tocar un botón.
- [ ] «Ver novedades» muestra el resumen. Una versión marcada con [Seguridad] muestra la etiqueta y el texto de seguridad.
- [ ] «Recordarme más tarde»: el aviso se oculta y no vuelve en el mismo arranque.
- [ ] «Omitir esta versión»: el aviso no vuelve con esa versión, al reabrir la app.
- [ ] Con una clase en Modo clase abierta, el aviso no aparece hasta cerrar la sesión.
- [ ] «Actualizar ahora»: descarga, instala y reinicia Edumi. Los datos siguen ahí.

## Archivos

- [ ] Importar un CSV: el diálogo de Windows abre, y la lectura funciona.
- [ ] Exportar un CSV o un DOCX: el diálogo «Guardar» aparece y el archivo se crea en la ruta elegida.
- [ ] «Abrir» un recurso de la Biblioteca abre el archivo con su programa.
- [ ] Un recurso que apunta a un .exe o .bat no se abre y muestra el aviso de seguridad.

## Borrado completo

- [ ] «Borrar todos los datos…» pide la frase. El botón queda bloqueado hasta escribir BORRAR TODO exacto.
- [ ] Con una clase en curso, el borrado se niega con el mensaje correspondiente.
- [ ] Después del borrado, la app vuelve vacía y sigue funcionando: se puede crear un curso.
