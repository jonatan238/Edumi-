# Classroom OS

Aplicación de escritorio para docentes (Windows), hecha con Tauri 2, Rust, SQLite, React y Tailwind. Diseño según `classroom.pdf` (Documento maestro v0.2).

Estado: **capa 1 (v0.1) completa**, **capa 2 (v0.9) en curso** y **capa 3 (v1.0) sin empezar**. Ver «Pendiente» abajo.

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
cargo test         # pruebas del backend (esquema, CRUD, validación, sesión, archivos y respaldos)
```

## Dónde se guardan los datos

En la carpeta de datos de la app:

- `classroom-os.sqlite3`: la base. Las migraciones se aplican al abrir la app; cada una corre en una transacción.
- `respaldos\`: copias de la base (`classroom-os-AAAAMMDD-HHMMSSmmm.sqlite3`). Se verifican con `PRAGMA integrity_check` al crearlas.
- `biblioteca\`: copias de los archivos importados con «Importar archivo» (modalidad administrado).

## Qué hace hoy

- **Inicio**: resumen, accesos rápidos y tareas pendientes.
- **Cursos**: lista, archivados, alumnos activos o excluidos, importación CSV de alumnos (columna `nombre`).
- **Ruleta**: cinco pestañas: Alumnos (no repetir y excluir), Preguntas (desde ítems tipo pregunta), Sorteos (ganadores sin repetir), Equipos (por cantidad o por alumnos, con mover alumnos y «Usar en el marcador») y Letras y números.
- **Juegos**: diez tipos con color propio. Se pueden jugar en Modo clase: trivia, verdadero o falso, completar espacios y detectar errores. Ordenar oraciones, memory, ahorcado, taboo, jeopardy y escape room se guardan pero todavía no tienen motor de juego.
- **Material didáctico**: colecciones, ítems por tipo, importación CSV de ítems (con validación fila por fila antes de guardar), exportación e importación de colecciones en JSON con `formatVersion`, y compositor de hojas (completar, verdadero o falso, preguntas) con impresión o PDF.
- **Planificador**: semana, planes de clase con constructor de actividades y control de tiempo. «Exportar PDF» usa la impresión del sistema (Guardar como PDF).
- **Traductorado**: espacio de trabajo con detección de términos del glosario en el texto, glosario con importación y exportación CSV, y contador de texto. Las acciones de IA siguen pendientes.
- **Biblioteca**: referencias a archivos externos o copias administradas, filtro por modalidad, «Abrir archivo» y «Volver a vincular» cuando la ruta cambió.
- **Académica**: calendario mensual, tareas, exámenes y materias.
- **Modo clase**: sesión con cronómetro, puntajes por equipo, deshacer y proyector en otro monitor. El proyector nunca recibe la respuesta correcta hasta que la docente la revela.
- **Configuración**: preferencias, módulos visibles, papelera, proyector, respaldos (crear, verificar, restaurar con copia previa, cantidad a conservar y respaldo automático al cerrar).
- **Interfaz**: diseño compacto con efecto de vidrio líquido en tarjetas y barra de navegación; respeta «reducir movimiento» del sistema. Pantalla completa con F11 o con el botón de la barra.
- Búsqueda global con `Ctrl+K`.

## Pendiente

- Juegos de la capa 2 restantes: ordenar oraciones, memory, ahorcado, taboo, jeopardy y escape room.
- Asistente IA: conexión a un proveedor y clave en el Administrador de credenciales de Windows. Hoy la pantalla existe pero no se conecta.
- Exportación DOCX (planificador y material).
- Comparador de traducciones (Traductorado).
- Ajuste fino de cada pantalla contra las capturas del documento (se hizo una pasada general de tamaños, colores y disposición, sin comparación píxel a píxel).
- Capa 3: atajos de teclado completos, registro técnico de errores, revisión de rendimiento contra los objetivos del §11.2, firma de código y actualizador. La firma y el actualizador necesitan decisiones y claves de la docente.

## Decisiones tomadas por defecto (sección 21 del documento)

- Papelera: 30 días antes de vaciarse sola al abrir la app.
- Respaldos: 10 conservados (configurable en Configuración). Respaldo automático al cerrar la ventana principal (activado por defecto).
- Escala de niveles: MCER A1–C2.

Estas decisiones pueden cambiarse más adelante sin tocar la estructura de datos.
