# Viteba · Desarrollo de Producto

Versión web (demo) de la aplicación de desarrollo de producto de Viteba: pipeline, mercado, ingredientes, proveedores y Comité de Nuevos Productos.

**Web:** https://vitebamarketing.github.io/desarrollo-producto/

La aplicación original vive en Claude: https://claude.ai/artifact/GGqkBpi7gFHint23ZTKnef

## Cómo está montado

| Archivo | Qué es |
|---|---|
| `app/index.html` | Copia exacta del código de la app de Claude. Cada commit es una versión publicada. |
| `index.html` | La misma app con una sola línea añadida, que carga `runtime.js`. Se genera con `scripts/build_web.py`. |
| `runtime.js` | Sustituye el entorno de Claude: pantalla de acceso, datos, descargas y adjuntos. |
| `nuevo.css`, `nuevo.js` | Diseño nuevo de la interfaz (estilos e iconos Lucide). Solo se cargan con el interruptor «Diseño nuevo» de arriba a la derecha. |
| `assets/` | Icono de la web e ilustraciones de los estados vacíos. |
| `data.enc` | Datos de la app cifrados (AES-256-GCM). Solo se descifran con la contraseña de acceso. |

## Datos y privacidad

- Los datos están cifrados: sin la contraseña no se pueden leer, aunque el repositorio sea público.
- La colección **costes** no se incluye nunca.
- Es una demo: los cambios que hace cada persona se guardan solo en su navegador y no se comparten.
- Los documentos adjuntos (brochures, cotizaciones, PDF de decks) siguen en la app de Claude.

## Cómo se actualiza

1. Se copia el código del artefacto de Claude en `app/index.html`.
2. `python3 scripts/build_web.py` genera `index.html`.
3. Para refrescar los datos: «Exportar» en la app de Claude y `python3 scripts/cifrar_datos.py exportacion.json CONTRASEÑA`. La exportación en claro no se sube nunca.
4. Commit y push: GitHub Pages publica la web en uno o dos minutos.
