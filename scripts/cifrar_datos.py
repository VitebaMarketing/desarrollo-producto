"""Cifra la exportación de la app (JSON) en data.enc con AES-256-GCM y clave PBKDF2-SHA256.
Uso: python3 scripts/cifrar_datos.py exportacion.json CONTRASEÑA
La exportación en claro no se sube nunca al repositorio. La colección costes se descarta siempre."""
import base64, json, os, sys, pathlib
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes
src, pwd = sys.argv[1], sys.argv[2]
d = json.load(open(src, encoding="utf-8"))
cs = d.get("colecciones", d)
cs.pop("costes", None)
pt = json.dumps({"exportado": d.get("exportado"), "colecciones": cs}, ensure_ascii=False, separators=(",", ":")).encode()
salt, iv, it = os.urandom(16), os.urandom(12), 310000
key = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=it).derive(pwd.encode())
ct = AESGCM(key).encrypt(iv, pt, None)
e = lambda b: base64.b64encode(b).decode()
out = pathlib.Path(__file__).resolve().parent.parent / "data.enc"
out.write_text(json.dumps({"v": 1, "iter": it, "salt": e(salt), "iv": e(iv), "ct": e(ct)}), encoding="utf-8")
print("data.enc:", len(pt), "bytes cifrados,", sum(len(v) for v in cs.values() if isinstance(v, dict)), "registros")
