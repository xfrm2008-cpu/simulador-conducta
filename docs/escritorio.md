# Versión de escritorio

> **En pausa (diciembre de 2026).** En Windows 11 con *Control inteligente de aplicaciones* activado, el sistema bloquea el instalador y el desinstalador por no tener firma digital, sin opción para continuar. Mientras no se firme el instalador, la forma recomendada de usar el simulador es la versión web: https://xfrm2008-cpu.github.io/simulador-conducta/

El simulador también se puede instalar como un programa de escritorio para Windows, macOS y Linux. Es el mismo simulador de la página web, con los mismos experimentos, guía, laboratorio libre y exportación a CSV, pero no necesita internet ni un navegador abierto.

## Cómo obtener los instaladores (docente)

1. Entre al repositorio en GitHub con su cuenta y abra **Releases** (columna derecha de la página principal del repositorio).
2. En la versión más reciente (por ejemplo *Simulador de Conducta v1.0.1*), descargue los archivos que necesite:

| Sistema | Archivo | Tamaño aproximado |
|---|---|---|
| Windows 10 u 11 | `Simulador de Conducta_1.0.1_x64-setup.exe` | 1.5 MB |
| macOS (Intel o Apple) | `Simulador de Conducta_1.0.1_universal.dmg` | 4 MB |
| Linux | `…_amd64.deb` (Ubuntu, Debian, Mint) o `…_amd64.AppImage` (cualquier distribución; incluye su propio motor web) | 2 MB / 77 MB |

3. Compártalos con los estudiantes como cualquier archivo: Google Drive, una memoria USB, el aula virtual, etc. El repositorio puede seguir siendo privado: los estudiantes no necesitan cuenta de GitHub.

## Cómo instalarlo (estudiantes)

**Windows.** Abra el archivo `…setup.exe`. Como el programa no tiene una firma comercial, Windows puede mostrar *"Windows protegió su PC"*: pulse **Más información** y luego **Ejecutar de todas formas**. El instalador no pide permisos de administrador y crea un acceso directo en el menú Inicio. El programa usa el componente WebView2, que ya viene en Windows 10 y 11; si faltara, el instalador lo descarga solo (eso sí requiere internet una vez).

**macOS.** Abra el `.dmg` y arrastre *Simulador de Conducta* a **Aplicaciones**. La primera vez, macOS dirá que no puede verificar al desarrollador: haga clic derecho (o Control + clic) sobre la app, elija **Abrir** y confirme **Abrir**. En macOS recientes, si no aparece esa opción, vaya a **Ajustes del Sistema → Privacidad y seguridad** y pulse **Abrir igualmente**.

**Linux.** Con el `.AppImage`: dele permiso de ejecución (clic derecho → Propiedades → Permisos → *Permitir ejecutar como programa*) y ábralo con doble clic. Con el `.deb`: ábralo con el instalador de software o con `sudo apt install ./archivo.deb`.

## Diferencias con la página web

- **Archivos descargados**: el CSV de datos y los experimentos guardados del laboratorio se guardan directamente en la carpeta **Descargas** del equipo (si ya existe un archivo con ese nombre, se añade "(2)", "(3)"…).
- **Experimentos sin terminar**: se guardan dentro del programa y se pueden continuar al volver a abrirlo, igual que en el navegador. No se comparten con lo que se haya hecho en la página web.
- **Actualizaciones**: el programa no se actualiza solo. Cuando haya una versión nueva, se descarga e instala el nuevo instalador encima del anterior (los experimentos guardados se conservan).

## Cómo se publica una versión nueva (mantenimiento)

El flujo `.github/workflows/desktop.yml` compila los instaladores en los servidores de GitHub (Windows, macOS y Linux). Se ejecuta:

- a mano desde **Actions → Instaladores de escritorio → Run workflow** (rama `main`), o
- al crear una etiqueta de versión `v…`.

En ambos casos publica (o completa) la *Release* `v<versión>` con los instaladores adjuntos, y también los deja como artefactos del flujo. Antes de publicar una versión nueva, suba el número de versión en `package.json`, `src-tauri/tauri.conf.json` y `src-tauri/Cargo.toml`. No se ejecuta en cada cambio porque en un repositorio privado los minutos de macOS cuentan diez veces.
