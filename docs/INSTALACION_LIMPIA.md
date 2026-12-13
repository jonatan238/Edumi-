# Procedimiento de instalación limpia

Objetivo: comprobar que Edumi se puede compilar, probar e instalar desde el repositorio, sin archivos locales que lo ayuden a funcionar.

Hay dos niveles. El primero se puede hacer en cualquier PC con el repositorio. El segundo necesita una cuenta de Windows nueva.

## Nivel 1: clon limpio (compilación y pruebas)

Se hace en una carpeta temporal, con un clon del repositorio. Así no entran `node_modules`, `target` ni archivos sin confirmar.

```powershell
$dir = Join-Path $env:TEMP ("edumi-limpia-" + [guid]::NewGuid())
git clone --branch main "C:\Users\jonat\OneDrive\Escritorio\classroom" $dir
cd $dir
npm ci
npm run typecheck
npm test
npm run build
cd src-tauri
cargo test
```

Criterios de aceptación:

- `npm ci` termina sin errores.
- `npm run typecheck` sale con código 0.
- `npm test` pasa todas las pruebas (ver el número en el informe de la versión).
- `npm run build` genera `dist/`.
- `cargo test` pasa todas las pruebas de Rust y no imprime advertencias.

Después de la prueba, borrar la carpeta temporal.

## Nivel 2: instalación en una cuenta de Windows nueva

Se hace en una cuenta de usuario nueva, para no tocar la instalación ni los datos de la docente.

1. Crear una cuenta de Windows nueva (Configuración > Cuentas > Otros usuarios). No hace falta que sea administradora.
2. Iniciar sesión con esa cuenta y copiar el instalador `Edumi_<versión>_x64-setup.exe` desde la release de GitHub.
3. Ejecutar el instalador y seguir el asistente. Anotar si Windows muestra advertencias.
4. Abrir Edumi. Comprobar en el orden:
   - La ventana abre a pantalla completa, con el logo en la barra.
   - La base se crea: la carpeta de datos (`%APPDATA%\com.classroomos.desktop`) contiene `classroom-os.sqlite3`.
   - Crear un curso, un alumno y un juego de ejemplo.
   - Cerrar y reabrir: los datos siguen.
   - Configuración > Datos y papelera > Respaldos: crear un respaldo y verificar que aparece.
   - Recorrer `docs/PRUEBAS_MANUALES.md` completo.
5. Desinstalar desde Configuración de Windows. Comprobar que la carpeta de instalación se borra.
6. Eliminar la cuenta de prueba.

Si algún paso falla, anotar el paso, el mensaje exacto y el archivo `registro.log` de la carpeta de datos.

## Registro de ejecuciones

| Fecha | Versión | Nivel 1 (clon) | Nivel 2 (cuenta nueva) | Observaciones |
|---|---|---|---|---|
| 2026-12-13 | 0.1.12 + cambios en 9565a50 | Aprobado: npm ci, typecheck, 69 pruebas TS, build, 33 pruebas Rust sin advertencias (130 archivos en el clon) | Pendiente: la docente la hace en una cuenta de Windows nueva | Compilar el instalador no se hizo en esta etapa. |
