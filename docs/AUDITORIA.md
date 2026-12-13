# Auditoría técnica de Edumi (diciembre 2026, versión 0.1.12)

Informe de la primera etapa. Cada punto tiene evidencia en el código (archivo y función). Lo que se corrigió figura en «Corregido en esta etapa»; lo demás queda en el plan.

## 1. Estado real del proyecto

- Versión instalable: 0.1.12, publicada en GitHub Releases con actualizador firmado.
- Pruebas: 55 pruebas de TypeScript (Vitest, solo lógica de dominio y librerías) y 17 de Rust (esquema, CRUD, validación, archivos, respaldos). Todas pasan. Compila sin advertencias.
- `npm audit --omit=dev`: 0 vulnerabilidades conocidas.
- No hay pruebas de interfaz ni de integración frontend-backend. No hay pruebas de instalación ni de restauración en una PC limpia (ver `docs/PRUEBAS_MANUALES.md`).

## 2. Arquitectura actual

- `src/domain/`: reglas de negocio puras (juegos, ruleta, comparador, diccionario). Bien separadas y testeadas.
- `src/lib/`: acceso a datos (`db.ts`), IPC (`backend.ts`), archivos, actualizaciones.
- `src/modules/<módulo>/`: una carpeta por pantalla. Algunas son grandes: `src/modules/juegos/GameRunner.tsx` (~480 líneas), `src/modules/modo-clase/` y `src/modules/planificador/PlanificadorPage.tsx`.
- `src/shell/`: navegación, tutorial, pantalla de carga.
- Backend Rust (`src-tauri/src/`): `commands.rs` (CRUD genérico con lista blanca), `schema.rs` (lista blanca de tablas, columnas y vínculos), `db.rs` (migraciones), `backups.rs`, `files.rs`, `session.rs` (proyector, ~570 líneas), `logs.rs`, `window.rs`.
- Comunicación React ↔ Rust: `invoke` de Tauri con nombres de comando fijos (`src/lib/backend.ts`, `call()`). En el navegador (`npm run dev`) se usa un respaldo en memoria, pero solo con `import.meta.env.DEV`, así que no llega al instalador.

Lo que está bien: el CRUD de Rust no arma SQL con texto libre (`schema::table()` y `build_fields()` validan cada nombre contra la lista blanca), y las migraciones corren cada una en transacción (`db::migrate`).

## 3. Problemas encontrados

| Prioridad | Problema | Evidencia |
|---|---|---|
| Alto | `open_resource` abría cualquier ruta con `explorer`, incluidos `.exe` y `.bat`. Un recurso guardado en la base podía ejecutar un programa. | `src-tauri/src/files.rs`, `open_resource` |
| Alto | La restauración de respaldos no volvía a correr las migraciones y no tenía pruebas. Un respaldo de versión anterior dejaba el esquema desactualizado, y uno de versión nueva podía romper la base. | `src-tauri/src/backups.rs`, `backup_restore` (versión anterior) |
| Alto | El actualizador instala en el arranque sin preguntar. Las reglas del proyecto piden confirmación del usuario antes de instalar. Es una decisión de producto que hay que confirmar (ver «Decisiones pendientes»). | `src/lib/updates.ts`, `updateOnLaunch`; `src/shell/StartupScreen.tsx` |
| Medio | `read_text_file`, `write_text_file`, `write_binary_file` y `path_exists` aceptan cualquier ruta desde el frontend. No hay alcance por carpeta ni por selección del usuario. | `src-tauri/src/files.rs`; `src-tauri/src/commands.rs`, `path_exists` |
| Medio | Nombres heredados del proyecto anterior (`classroom-os`): identificador `com.classroomos.desktop`, base `classroom-os.sqlite3`, prefijo de respaldos. Cambiarlos sin migración separa los datos de la docente de la app. | `src-tauri/tauri.conf.json`; `src-tauri/src/lib.rs`; `src-tauri/src/backups.rs` |
| Medio | Documentación desactualizada: el README decía versión 0.1.2. | `README.md` (corregido en esta etapa) |
| Medio | Pruebas parciales en archivos: se prueban lectura con límite y escritura, pero no `path_exists` ni `write_binary_file`. | `src-tauri/src/files.rs`, `commands.rs` |
| Bajo | `session.rs` (~570 líneas) y `commands.rs` (~390 líneas) concentran demasiadas responsabilidades. | Tamaños de los archivos |
| Bajo | No hay pruebas de componentes React. Los formularios y los estados de carga se verifican solo a mano. | `src/**/*.test.ts` (todas son de dominio o librerías) |

## 4. Vulnerabilidades y riesgos

- **CSP** (`tauri.conf.json`): `default-src 'self'`, sin `eval` ni scripts externos. `connect-src` solo permite `api.dictionaryapi.dev` y `api.mymemory.translated.net`. Bien.
- **Capabilities** (`src-tauri/capabilities/default.json`): permisos mínimos para las ventanas `main` y `projector`. Los comandos propios de Rust no pasan por capabilities, así que su control depende del código Rust (punto de arriba).
- **Claves**: no hay claves de IA guardadas. El campo de API key está deshabilitado (`ConfiguracionPage.tsx`). La clave privada del actualizador está fuera del repo.
- **Datos**: todo local (SQLite en la carpeta de datos de la app). No hay telemetría ni llamadas externas salvo los diccionarios.
- **Riesgo residual**: si el frontend fuera comprometido (por ejemplo, por contenido malicioso pegado en una pregunta), podría llamar a los comandos de archivos con cualquier ruta. Por eso el alcance de rutas es prioridad media.

## 5. Funcionalidades incompletas

- Asistente IA: la pantalla existe, no se conecta a ningún proveedor (declarado en la app y en el README).
- Firma de código de Windows: los instaladores no tienen certificado. El actualizador sí va firmado.
- Multiusuario, licencias y planes: no existen todavía (ver «Preparación comercial»).

## 6. Problemas de diseño y usabilidad

- Corregido en esta etapa: el diálogo de edición se cortaba arriba en pantallas bajas; las tarjetas de juegos ocupaban demasiado alto; el logo era un ícono genérico.
- Pendiente: los textos y estados vacíos son consistentes en la mayoría de pantallas, pero no hay una revisión sistemática de foco por teclado en todos los módulos.

## 7. Deuda técnica

- Tamaño de algunos archivos (ver sección 3).
- Estilos con clases repetidas en varios módulos. Hay tokens de diseño en `src/index.css`, pero no se aplican en todos lados (radios, sombras y espacios).
- Dos sistemas de respaldo paralelos en la app (copias en `respaldos/` y copias de la biblioteca) sin una capa común.

## 8. Problemas de testing

- 55 pruebas TS y 17 Rust. Cobertura de la lógica de dominio buena; cobertura de componentes y de flujos completos, nula.
- No se probó la instalación en una PC limpia en esta etapa.
- La restauración de respaldos ahora tiene prueba de ida y vuelta (con migraciones) y prueba de rechazo de versión nueva.

## 9. Preparación comercial

- Usuarios: la base es de un solo usuario local. Para varios usuarios hace falta una tabla de cuentas y que cada registro tenga dueño. No existe todavía.
- Planes y permisos: no hay un sistema centralizado de capacidades. Recomendación: un módulo `src/domain/plan.ts` que diga qué puede hacer cada plan, y una comprobación equivalente en Rust antes de cada comando premium. No se implementó porque no hay planes definidos.
- Suscripciones: no hay pasarela de pagos (correcto por ahora).
- IA: cuando se conecte, las claves deben ir al Administrador de credenciales de Windows y las llamadas, desde Rust. Nada de claves en el frontend.
- Datos: local-first, con respaldos y exportación. Falta un borrado completo de datos de una persona (derecho de supresión) como comando explícito.

## 10. Plan de correcciones por prioridad

**Corregido en esta etapa**

1. (Alto) `open_resource` bloquea programas y scripts (`.exe`, `.bat`, `.ps1`, `.lnk`, etc.) y lo dice en español. Prueba: `blocks_programs_and_scripts_but_not_documents`.
2. (Alto) La restauración vuelve a aplicar las migraciones y rechaza respaldos de versión más nueva. Pruebas: `restore_brings_back_data_and_keeps_schema`, `restore_refuses_backups_from_a_newer_version`.
3. (Medio) Respaldos nuevos con prefijo `edumi-`; los `classroom-os-` siguen listándose y restaurándose. Prueba: `creates_verifies_prunes_and_names` (con nombre legado).
4. (Medio) Logo nuevo en la barra, la pantalla de carga, el favicon y los íconos de Windows.
5. (Medio) README con versión y nombres heredados actualizados.

**Pendiente, en orden de prioridad**

1. (Alto) Decidir la política de actualización (ver abajo). Hoy instala sin preguntar.
2. (Medio) Acotar las rutas de `read_text_file`, `write_text_file`, `write_binary_file` y `path_exists` a las que el usuario eligió con el diálogo nativo.
3. (Medio) Pruebas de componentes para formularios clave (alta de juego, preguntas, respaldos) y pruebas de integración con la base real.
4. (Medio) Plan de instalación limpia: instalar la última versión en una PC sin Edumi y recorrer `docs/PRUEBAS_MANUALES.md`.
5. (Bajo) Dividir `session.rs`, `commands.rs` y `GameRunner.tsx` por responsabilidad.
6. (Bajo) Módulo centralizado de planes y permisos (sin pagos).

## Decisiones pendientes (necesitan tu respuesta)

- **Actualización automática**: hoy Edumi busca e instala al abrir, sin preguntar, porque lo pediste. La auditoría indica que debe pedir confirmación y permitir posponer. ¿Cuál preferís?
- **Nombres heredados**: mantener `com.classroomos.desktop` y `classroom-os.sqlite3` (recomendado, no hay pérdida de datos) o migrarlos con una copia de datos. Cambiarlos sin migración borraría la base de la docente.

## Estado tras la segunda etapa

Decisiones de la docente: actualizaciones con consentimiento, conservar los identificadores heredados, y el orden de trabajo que sigue.

| Punto | Estado | Evidencia |
|---|---|---|
| 1. Archivos solo de rutas elegidas en diálogo nativo | Hecho | `src-tauri/src/grants.rs`, `files.rs`; pruebas `reads_and_writes_need_a_grant_from_the_dialog`, `import_copies_only_granted_files_into_the_library`. El diálogo lo abre Rust; el permiso es de un solo uso. |
| 1b. Abrir solo recursos registrados | Hecho | `files.rs` (`may_open`, `resource_is_registered`); prueba `open_is_limited_to_registered_resources`. |
| 2. Política de actualizaciones | Hecho en código; falta probar la instalación real | `src/domain/actualizaciones.ts` (7 pruebas), `src/lib/updates.ts`, `src/shell/UpdateOffer.tsx`. El aviso no se vio en la app de escritorio: la vista previa no tiene el actualizador. |
| 3. Pruebas de comandos de archivo y flujos | Parcial | Rust: 33 pruebas, incluidas las de permisos, importación, escritura y recuperación. TypeScript: 69. No hay pruebas automáticas de la interfaz (no hay librería de pruebas de componentes instalada). |
| 4. Procedimiento de instalación limpia | Nivel 1 ejecutado (ver `docs/INSTALACION_LIMPIA.md`); nivel 2 pendiente | Requiere una cuenta de Windows nueva, que la hace la docente. |
| 5. Problemas encontrados en pruebas | Ver registro abajo | |
| Capacidades Free/Premium | Hecho (sin cobrar nada) | `src/domain/capacidades.ts`. Todas las capacidades son gratuitas hasta decidir el plan. |
| Borrado completo y seguro | Hecho | `src-tauri/src/erase.rs` (4 pruebas), `src/modules/configuracion/EraseCard.tsx`. Verificado en la vista previa: el botón queda bloqueado hasta escribir la frase exacta. Límite: el borrado de archivos no es forense en SSD. |
| Recuperación y respaldos | Hecho | `db.rs` (`migrate_with`), `backups.rs`: migración fallida, respaldo corrupto, respaldo cortado, respaldo con datos en WAL, restauración. |
| Dividir archivos grandes | No hecho, a propósito | Se dividirá cuando haya una responsabilidad que separar. |

### Problemas detectados durante la segunda etapa

- Mi propia prueba de migración usaba SQL válido como si fuera un error. Se corrigió y ahora falla por una tabla inexistente.
- El borrado habría eliminado el archivo de la base al borrar `classroom-os.sqlite3` de la carpeta de datos. Se corrigió: solo se borran los dos registros de errores.
- La prueba de borrado sembraba una preferencia que ya existía por la migración. Se corrigió.
- La prueba de capacidades comparaba una función local consigo misma. Se reemplazó por una que prueba el código real.

### Pendientes conocidos (no resueltos)

- `path_exists` acepta cualquier ruta y devuelve solo si existe. Bajo riesgo; queda para revisar.
- Un permiso de «Volver a vincular» no se consume: queda disponible hasta reiniciar la app. Es una elección de la docente, pero debería gastarse al usarla.
- Un recurso de la base puede apuntar a cualquier archivo (el comando genérico de la base lo permite). `open_resource` lo acepta si no es programa o script.
- El aviso de actualización y el borrado no se probaron en la app instalada. Ver `docs/PRUEBAS_MANUALES.md`.
