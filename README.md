# Edumi

Aplicación de escritorio para docentes (Windows), hecha con Tauri 2, Rust, SQLite, React y Tailwind. Diseño según `classroom.pdf` (Documento maestro v0.2).

Estado: **versión 0.1.21**. Las capas 1 y 2 están hechas, salvo la conexión con el asistente de IA y la firma de código de Windows, que quedan para más adelante. Ver «Pendiente».

Logo: `src/assets/edumi-logo.png` (fuente de los íconos en `src-tauri/icons` y del favicon en `public/favicon.png`).

## Nombres técnicos heredados

Algunos nombres internos conservan el nombre anterior del proyecto (`classroom-os`) porque cambiarlos separaría los datos de la docente de la app:

- Identificador de la app: `com.classroomos.desktop` (define la carpeta de datos de Windows).
- Base de datos: `classroom-os.sqlite3`.
- Respaldos nuevos: `edumi-AAAAMMDD-HHMMSSmmm.sqlite3`. Los respaldos viejos `classroom-os-…` siguen listándose y restaurándose.

Cambiar cualquiera de estos nombres requiere una migración de datos. Ver `docs/AUDITORIA.md`.

## Requisitos

- Node.js 20 o superior
- Rust (toolchain `stable`, con `rustup`)
- Visual Studio Build Tools con la carga de trabajo **Desarrollo para escritorio con C++** (necesario para compilar Rust en Windows)

## Comandos

```powershell
npm install
npm run dev        # solo interfaz en el navegador (usa un respaldo en memoria, sin base de datos ni archivos)
npm run tauri dev  # aplicación de escritorio completa
npm run typecheck  # verificación de tipos de TypeScript
npm test           # pruebas unitarias de dominio (Vitest)
npm run build      # build de producción de la interfaz
npm run tauri build # instaladores de Windows (MSI y NSIS) en src-tauri\target\release\bundle
cd src-tauri
cargo test         # pruebas del backend (esquema, CRUD, validación, sesión, archivos, respaldos y registro)
```

Para compilar un instalador firmado para el actualizador hace falta la clave privada en `TAURI_SIGNING_PRIVATE_KEY` (ver «Publicar una versión»).

## Dónde se guardan los datos

En la carpeta de datos de la app:

- `classroom-os.sqlite3`: la base. Las migraciones se aplican al abrir la app; cada una corre en una transacción.
- `respaldos\`: copias de la base (`edumi-AAAAMMDD-HHMMSSmmm.sqlite3`). Se verifican con `PRAGMA integrity_check` al crearlas.
- `biblioteca\`: copias de los archivos importados con «Importar archivo» (modalidad administrada).
- `registro.log`: errores de la app y pánicos del backend. Si pasa de 1 MB, se guarda como `registro.anterior.log`. Se abre desde Configuración > Datos y papelera > Registro de errores.

## Qué hace hoy

- **Inicio**: resumen, accesos rápidos, tareas pendientes y una guía de primeros pasos que se marca sola a medida que cargás cosas.
- **Cursos**: cursos, archivados, alumnos activos o excluidos, e importación CSV de alumnos (columna `nombre`).
- **Ruleta**: cinco pestañas. Alumnos (no repetir, excluir y «Pantalla grande» para proyectarla), Preguntas (desde ítems tipo pregunta), Sorteos (ganadores sin repetir), Equipos (por cantidad o por alumnos, con mover alumnos y «Usar en el marcador») y Letras y números.
- **Juegos**: nueve tipos jugables en Modo clase: trivia, verdadero o falso, completar espacios, ordenar oraciones, detectar errores, memory, ahorcado, taboo y jeopardy. Cada juego tiene sus preguntas dentro del editor.
- **Material didáctico**: colecciones, ítems por tipo, importación CSV de ítems (con validación fila por fila), exportación e importación de colecciones en JSON, y compositor de hojas (completar, verdadero o falso, preguntas) con impresión, PDF o Word (DOCX).
- **Planificador**: calendario del mes completo, planificaciones de clase con constructor de actividades y control de tiempo, plantillas («Guardar como plantilla» y «Plantillas») y exportación a PDF (impresión del sistema) o DOCX.
- **Traductorado**: espacio de trabajo con detección de términos del glosario, glosario con importación y exportación CSV, contador de texto, y **comparador** de dos traducciones que marca en rosa y azul las palabras que solo aparecen en una.
- **Biblioteca**: referencias a archivos externos o copias administradas, filtro por modalidad, «Abrir archivo» y «Volver a vincular» cuando la ruta cambió.
- **Académica**: calendario mensual, tareas, exámenes y materias.
- **Modo clase**: sesión con cronómetro (con límite o sin límite, que cuenta hacia arriba), puntajes por equipo, deshacer y proyector en otro monitor. El proyector nunca recibe la respuesta correcta hasta que la docente la revela.
- **Configuración**: preferencias, módulos visibles, papelera, proyector, respaldos (crear, verificar, restaurar con copia previa, cantidad a conservar y respaldo automático al cerrar), datos de ejemplo para probar sin cargar todo, registro de errores, actualizaciones y versión instalada.
- **Interfaz**: diseño a todo el ancho con efecto de vidrio líquido en tarjetas y barra de navegación; los botones y tarjetas crecen un poco al pasar el mouse; respeta «reducir movimiento» del sistema.
- **Ventana**: se abre en pantalla completa. La barra tiene la burbuja de minimizar, pantalla completa y cerrar, y un botón rápido de actualizar.
- **Atajos**: `Ctrl+K` buscar en toda la app, `F11` pantalla completa, `?` ver todos los atajos, `Esc` cerrar ventanas. En Modo clase: `←` `→` navegar, `Espacio` revelar, `P` pausar el tiempo, `Ctrl+Z` deshacer.

## Pendiente

- **Asistente IA**: conexión a un proveedor y clave en el Administrador de credenciales de Windows. Hoy la pantalla existe pero no se conecta. Las acciones de IA del Traductorado quedan igual.
- **Firma de código de Windows**: los instaladores no tienen certificado, así que Windows muestra una advertencia de editor desconocido. El actualizador sí va firmado.
- **Ajuste fino contra las capturas del documento**: se hizo una pasada general de tamaños, colores y disposición, sin comparación píxel a píxel.
- **Pruebas manuales de la app instalada**: ver `docs/PRUEBAS_MANUALES.md`.

## Publicar una versión

1. Subir `version` en `package.json`, `src-tauri/tauri.conf.json` y `src-tauri/Cargo.toml`.
2. Compilar con la clave del actualizador (`TAURI_SIGNING_PRIVATE_KEY` apuntando a `%USERPROFILE%\.tauri\edumi-updater.key`, y `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` vacía).
3. Generar `latest.json` con `version`, `notes`, `pub_date` y `platforms.windows-x86_64.{signature,url}`, con la firma del `.sig` del instalador NSIS. Si la versión corrige un problema de seguridad, empezá las `notes` con `[Seguridad]`: el aviso lo destaca y vuelve a ofrecerse antes.
4. Crear el release en GitHub con el instalador, el MSI y `latest.json`.

La clave privada no va al repositorio. Guardá una copia fuera de la PC.

## Actualizaciones

Al abrir, Edumi busca una versión nueva y **no la instala sola**. Muestra un aviso con la versión, las novedades y tres opciones: «Actualizar ahora», «Recordarme más tarde» (un día; cuatro horas si es de seguridad) y «Omitir esta versión» (solo esa versión; una más nueva vuelve a ofrecerse). El aviso no aparece durante una clase en Modo clase. La regla está en `src/domain/actualizaciones.ts`.

## Permisos de archivos

Los archivos que Edumi lee, escribe o importa los elige la docente en un diálogo nativo que abre el backend (`src-tauri/src/grants.rs`). Cada elección da un permiso de un solo uso. Lo que no se eligió en un diálogo no se puede leer ni escribir. «Abrir» solo funciona para recursos de la Biblioteca y el registro de errores, y nunca para programas o scripts.

## Borrar todos los datos

Configuración > Datos y papelera > «Borrar todos los datos…». Pide escribir `BORRAR TODO`, se niega si hay una clase en curso y borra la base, la Biblioteca, los respaldos y los registros. No crea un respaldo antes. Ver `src-tauri/src/erase.rs` para lo que garantiza y lo que no.

## Capacidades por plan

`src/domain/capacidades.ts` centraliza qué incluye cada plan (Free y Premium). Hoy no hay pagos ni licencias y todas las capacidades son gratuitas.

## Decisiones tomadas por defecto (sección 21 del documento)

- Papelera: 30 días antes de vaciarse sola al abrir la app.
- Respaldos: 10 conservados (configurable en Configuración). Respaldo automático al cerrar la ventana principal (activado por defecto).
- Escala de niveles: MCER A1–C2.

Estas decisiones pueden cambiarse más adelante sin tocar la estructura de datos.
