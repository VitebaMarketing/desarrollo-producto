"""Genera index.html (web) a partir de app/index.html (copia exacta del artefacto de Claude).
Lo único que cambia es una línea: carga runtime.js, que sustituye al entorno de Claude."""
import pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
app = (root / "app" / "index.html").read_text(encoding="utf-8")
tag = '<script src="runtime.js"></script>'
assert app.count("<head>") == 1, "Se esperaba un único <head>"
(root / "index.html").write_text(app.replace("<head>", "<head>" + tag, 1), encoding="utf-8")
print("index.html generado")
