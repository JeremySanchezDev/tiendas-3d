"""Quita el grano de un mapa de luz con Open Image Denoise (viene dentro de bpy): conserva los bordes de sombra y los valores altos.
from oidn import limpiar;  limpiar(luz)     luz: (alto, ancho, 3) lineal; los puntos sin dueño (negro) no cuentan"""

import ctypes as C, os, sys
import numpy as np
from scipy.ndimage import distance_transform_edt

CARPETA = os.path.join(sys.prefix, "Lib", "site-packages", "bpy")


def abrir():
    os.add_dll_directory(CARPETA)
    [
        C.CDLL(os.path.join(CARPETA, n))
        for n in ("tbb12.dll", "OpenImageDenoise_core.dll", "OpenImageDenoise_device_cpu.dll")
    ]
    d = C.CDLL(os.path.join(CARPETA, "OpenImageDenoise.dll"))
    P, S = C.c_void_p, C.c_size_t
    for n, r, a in (
        ("oidnNewDevice", P, [C.c_int]),
        ("oidnCommitDevice", None, [P]),
        ("oidnNewFilter", P, [P, C.c_char_p]),
        ("oidnSetSharedFilterImage", None, [P, C.c_char_p, P, C.c_int, S, S, S, S, S]),
        ("oidnSetFilterBool", None, [P, C.c_char_p, C.c_bool]),
        ("oidnSetFilterInt", None, [P, C.c_char_p, C.c_int]),
        ("oidnSetDeviceInt", None, [P, C.c_char_p, C.c_int]),
        ("oidnCommitFilter", None, [P]),
        ("oidnExecuteFilter", None, [P]),
        ("oidnGetDeviceError", C.c_int, [P, C.POINTER(C.c_char_p)]),
        ("oidnReleaseFilter", None, [P]),
        ("oidnReleaseDevice", None, [P]),
    ):
        f = getattr(d, n)
        f.restype = r
        f.argtypes = a
    return d


def limpiar(luz, hilos=6, memoria=1500):
    d = abrir()
    L = np.ascontiguousarray(luz, "f4")
    lleno = L.sum(-1) > 1e-6
    L = (
        L[tuple(distance_transform_edt(~lleno, return_distances=False, return_indices=True))].copy()
        if not lleno.all()
        else L.copy()
    )  # el vacío copia al vecino: así no oscurece los bordes
    sal = np.empty_like(L)
    H, W = L.shape[:2]
    dev = d.oidnNewDevice(1)
    d.oidnSetDeviceInt(dev, b"numThreads", hilos)
    d.oidnCommitDevice(dev)
    f = d.oidnNewFilter(dev, b"RT")
    d.oidnSetFilterBool(f, b"hdr", True)
    for n, a in ((b"color", L), (b"output", sal)):
        d.oidnSetSharedFilterImage(f, n, a.ctypes.data, 3, W, H, 0, 0, 0)
    d.oidnSetFilterInt(f, b"maxMemoryMB", memoria)
    d.oidnCommitFilter(f)
    d.oidnExecuteFilter(f)
    m = C.c_char_p()
    e = d.oidnGetDeviceError(dev, C.byref(m))
    d.oidnReleaseFilter(f)
    d.oidnReleaseDevice(dev)
    if e:
        raise RuntimeError(f"OIDN {e}: {m.value}")
    return np.where(lleno[..., None], np.maximum(sal, 0), 0)


if __name__ == "__main__":
    a = np.load(sys.argv[1])
    np.save(sys.argv[2], limpiar(a).astype("f4"))
