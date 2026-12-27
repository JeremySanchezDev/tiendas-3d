"""luz.npy (lineal) -> PNG sRGB de 8 bits con escala. Quita el grano del horneado y reparte el error de redondeo para que los degradados no hagan franjas.
python luz_final.py luz.npy salida.png [lado]     TOPE=1.6 fija la luz más alta que se guarda (con tiras LED cerca de las paredes, el máximo real robaría precisión al resto)"""

import os, sys, json, numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from oidn import limpiar

ent, sal = sys.argv[1:3]
L = np.load(ent)
lado = int(sys.argv[3]) if len(sys.argv) > 3 else L.shape[0]
lleno = L.sum(-1) > 1e-6
L = limpiar(L)
esc = float(os.environ.get("TOPE", 0)) or float(np.percentile(L[lleno], 99.7))
x = np.clip(L / esc, 0, 1)
s = np.where(x <= 0.0031308, x * 12.92, 1.055 * np.clip(x, 1e-9, None) ** (1 / 2.4) - 0.055)
r = np.random.default_rng(3)
im = Image.fromarray(
    np.clip(s * 255 + 0.5 + (r.random(s.shape[:2]) - r.random(s.shape[:2]))[..., None] * 0.5 * (s > 0), 0, 255).astype(
        "u1"
    )
)
if lado != L.shape[0]:
    im = im.resize((lado, lado), Image.LANCZOS)
im.save(sal)
json.dump(dict(escala=esc), open(sal.replace(".png", ".json"), "w"))
print("escala", round(esc, 4), "ocupado", round(lleno.mean(), 3), "media", L[lleno].mean(0).round(3))
