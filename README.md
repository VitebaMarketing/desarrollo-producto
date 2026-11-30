# Viteba · Desarrollo de Producto

Control de versiones de la aplicación de desarrollo de producto de Viteba (pipeline, radar de competencia, ingredientes, proveedores y Comité de Nuevos Productos).

La aplicación vive en Claude: https://claude.ai/artifact/GGqkBpi7gFHint23ZTKnef. Sigue siendo la fuente de verdad. Este repositorio guarda copias con historial; no se ejecuta desde aquí.

## Qué hay en el repo

| Carpeta | Contenido |
|---|---|
| `app/index.html` | Código de la aplicación. Cada commit es una versión publicada. |
| `data/<colección>.json` | Copia de los datos de cada colección, sin los registros archivados (papelera). |

## Qué no hay en el repo

- **Costes** (`costes`): la colección es privada en la app y no se sube aquí.
- **Documentos adjuntos** (brochures, catálogos, cotizaciones y PDF de los decks): se quedan en la app. En los datos solo aparece la referencia.
- **PowerPoint de los comités**: siguen en el Proyecto de Claude (`claude/comites/AAAA-MM/`).

## Historial

El historial empieza el 23/11/2026, con las copias de seguridad que había en el Proyecto. Las copias anteriores (09/11, 12/11 y 16/11) siguen en el Proyecto, en `claude/backups/`.

## Cómo se actualiza

Cada vez que Claude cambia la app, se hace un commit con el código nuevo y un mensaje que explica el cambio. Los datos se actualizan cuando se pide una copia («actualiza el repo» o «haz copia de los datos»).
