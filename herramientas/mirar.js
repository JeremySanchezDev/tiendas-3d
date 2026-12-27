// Cámara libre para revisar detalles: se pega en la consola (o con js: en probar.mjs). mirar(x, y, z, haciaX, haciaY, haciaZ, fov)
window.mirar = (x, y, z, a, b, c, fov = 40) => {
  const m = window.mundo();
  m.bucle.parar();
  const e = m.etapa,
    k = e.camara;
  k.position.set(x, y, z);
  k.lookAt(a, b, c);
  const f = k.fov;
  k.fov = fov;
  k.updateProjectionMatrix();
  k.updateMatrixWorld();
  (m.inv?.lote ?? m.taller.piezas).detallar(k.position, e.perfil.lod);
  m.inv?.sombrear?.();
  e.r.info.reset();
  e.r.render(e.escena, k);
  k.fov = f;
  k.updateProjectionMatrix();
};
