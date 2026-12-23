"""Monta la exportación de la app a partir de las lecturas de su base de datos.
Cada colección se lee con la herramienta db_list del artefacto (as_file=true, limit=1000)
y su archivo se copia como <carpeta>/<coleccion>.jsonl (una línea por documento: id, data, version, updatedAt).
Si una colección tiene más de 1000 registros, se concatenan las páginas en el mismo .jsonl.

Uso: python3 scripts/export_desde_db.py CARPETA salida.json
Después: python3 scripts/cifrar_datos.py salida.json CONTRASEÑA
La colección costes no se lee ni se exporta nunca."""
import json, sys, pathlib, datetime

COLECCIONES = ["pipeline", "cmo", "packaging", "prov_ingredientes", "radar", "competidores", "tendencias",
    "ingredientes", "comites", "agenda", "acuerdos", "formulas", "formulacion_proyecto", "propuestas_cmo",
    "stage_gate", "pasos_fase", "cambios_fase", "eventos_proyecto", "concepto_producto", "benchmarks",
    "cmo_benchmark", "fabricaciones", "estudios", "claims", "materiales_pack", "documentos", "config",
    "radar_pendientes", "historial"]

carpeta, salida = pathlib.Path(sys.argv[1]), sys.argv[2]
cols, faltan = {}, []
for c in COLECCIONES:
    f = carpeta / f"{c}.jsonl"
    if not f.exists():
        faltan.append(c); continue
    docs = {}
    for linea in f.read_text(encoding="utf-8").splitlines():
        if not linea.strip():
            continue
        o = json.loads(linea)
        if "data" not in o:
            raise SystemExit(f"{c}/{o.get('id')}: documento demasiado grande, sin datos")
        docs[o["id"]] = o["data"]
    cols[c] = docs
if faltan:
    raise SystemExit("Faltan colecciones: " + ", ".join(faltan))
cols.pop("costes", None)
out = {"app": "Viteba · Desarrollo de Producto",
       "exportado": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z"),
       "colecciones": cols, "total_registros": sum(len(v) for v in cols.values())}
pathlib.Path(salida).write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
print("exportación:", out["total_registros"], "registros en", len(cols), "colecciones")
