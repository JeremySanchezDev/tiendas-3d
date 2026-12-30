# Los modelos y las texturas

Todo lo que se ve en las dos tiendas se construye aquí con código. Solo hace falta para cambiar un modelo: los archivos que usa la web ya están en `vivero/public` y `zocalo/public`.

## Qué se necesita

```sh
uv venv --python 3.13 entorno
uv pip install --python entorno bpy==5.2.6 numpy scipy pillow
uv pip install --target humanos anny==0.6.2     # solo para las personas
```

En Windows, para no instalar nada en el sistema, todo cabe en `.blender/` (git no la mira): `uv` suelto en `.blender/uv` y, con `UV_PYTHON_INSTALL_DIR` y `UV_CACHE_DIR` apuntando ahí, el entorno en `.blender/entorno`.

Abajo, `python` es el de ese entorno y `T` una carpeta de trabajo fuera del proyecto (ocupa unos 4 GB). Las variables `HILOS` y `PROCESOS` dicen cuántos núcleos usar.

`plano.json`, en `src/datos` de cada tienda, es el plano: lo leen el arte y la web. Si mueves una mesa ahí, hay que volver a hornear la luz de la sala.

## Vivero

| Paso                               | Orden                                                                                                                                                                                                                                                                     |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Texturas que se repiten            | `python arte/comun/tejas.py T/tex`<br>`python arte/comun/grano.py T/tex/grano.png`<br>`python arte/comun/escanear_tierra.py T/tex maceta`, y lo mismo con `huerto` y `pirca`<br>`python arte/vivero/tela.py T/tex`<br>`python arte/vivero/exterior.py T/tex/exterior.png` |
| Muros de las tres zonas            | `LADO=2048 python arte/vivero/muros.py T/tex [adobe\|inca\|cana]`: adobe con base de canto rodado, piedra labrada y caña amarrada                                                                                                                                           |
| Hojas, flores y tierra             | `python arte/vivero/atlas_plantas.py T/tex`                                                                                                                                                                                                                               |
| Plantas                            | `python arte/vivero/hornear_plantas.py T/plantas [planta…]`                                                                                                                                                                                                               |
| Frutales, medicinales y decorativas del Perú | `python arte/vivero/peru.py T/peru [planta…]`, y después `node herramientas/empacar-peru.mjs T/peru`: traen su maceta y salen a `recursos/peru.bin` |
| Lo que se ve de cerca              | `python arte/vivero/cerca.py T/plantas T/tex T/cerca [planta…]`                                                                                                                                                                                                           |
| Cómo se marchitan y qué se explica | `python arte/vivero/esqueleto.py T/plantas T/esqueleto [planta…]`                                                                                                                                                                                                         |
| Carretilla y manta                 | `python arte/vivero/carretilla.py T/carretilla.glb T/tex`<br>`python arte/vivero/manta.py T/entorno/manta.npy 4.2 1.1 0.78`                                                                                                                                               |
| Sala con su luz                    | `python arte/vivero/hornear_entorno.py T/entorno T/tex`<br>`python arte/comun/luz_final.py T/entorno/luz.npy T/entorno/luz.png`                                                                                                                                           |
| Retratos del catálogo              | `python arte/vivero/retratos.py T/plantas T/tex T/retratos [planta…]`                                                                                                                                                                                                     |

La chacra se hace aparte, porque solo se baja al ir a ella: `python arte/vivero/hornear_plantas.py T/chacra [pieza…]`, con las formas de `chacra.py`, da el cobertizo, el cerco, las matas y las piezas de cada tierra, y `python arte/vivero/panorama.py` pinta el paisaje de costa, sierra y selva. `node herramientas/empacar-chacra.mjs T/chacra` lleva las mallas a la web.

El plano de la sala, con sus mesas, sus medidas y su piso, está en `vivero/plano.svg`; el que manda es `vivero/src/datos/plano.ts`.

La luz del pueblo que se ve por la entrada también sale de Blender. Las casas las levanta la web con `vivero/src/escena/pueblo.ts`; si las cambias, vuelve a hornear (medio minuto):

```sh
node herramientas/pueblo.mjs sacar T
python arte/vivero/pueblo.py T
node herramientas/pueblo.mjs guardar T
```

De ahí a la web:

```sh
node herramientas/empacar-vivero.mjs T
node herramientas/texturas-vivero.mjs T && node herramientas/ktx.mjs T/ktx_vivero.json
node herramientas/cerca.mjs T/cerca vivero/public/recursos/cerca
node herramientas/retratos.mjs T/retratos vivero/public/retratos 400
```

Para cambiar una sola planta basta con `hornear_plantas`, `cerca`, `esqueleto`, `retratos` y sus pasos de vuelta. El esqueleto y las texturas de cerca dependen del orden de los vértices: si se rehace la planta, se rehacen los dos.

## Al Cubo (`zocalo`)

| Paso                           | Orden                                                                                                                                                                                   |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Texturas que se repiten        | Las mismas de `comun/tejas.py` y `comun/grano.py`                                                                                                                                       |
| Mural, rótulos y calle         | `python arte/zocalo/grafica.py T/tex`<br>`python arte/zocalo/calle.py T/tex`                                                                                                            |
| Metales, circuitos y etiquetas | `python arte/zocalo/atlas_piezas.py T/tex`, y otra vez con `grande` al final                                                                                                            |
| Dónde encaja cada pieza        | `python arte/zocalo/encaje.py zocalo/src/datos/encaje.json`<br>`python arte/zocalo/estantes.py zocalo/src/datos/estantes.json`                                                          |
| Piezas y equipos armados       | `python arte/zocalo/hornear_piezas.py T/piezas [pieza…]`<br>`python arte/zocalo/equipos.py T/piezas`                                                                                    |
| Lo que se ve de cerca          | `python arte/zocalo/cerca.py T/piezas T/tex T/cerca_z [pieza…]`                                                                                                                         |
| Retratos y cajas de venta      | `python arte/zocalo/retratos.py T/tex T/retratos_z [pieza…]`<br>`node herramientas/productos.mjs T/productos.json`<br>`python arte/zocalo/cajas.py T/productos.json T/retratos_z T/tex` |
| Carrito                        | `python arte/zocalo/carrito.py T/carrito.glb T/tex`                                                                                                                                     |
| Sala con su luz                | `python arte/zocalo/hornear_entorno.py T/entorno_z T/tex T/piezas`<br>`TOPE=1.6 python arte/comun/luz_final.py T/entorno_z/luz.npy T/entorno_z/luz.png`                                 |

De ahí a la web:

```sh
node herramientas/empacar-zocalo.mjs T
node herramientas/texturas-zocalo.mjs T && node herramientas/ktx.mjs T/ktx_zocalo.json
node herramientas/cerca.mjs T/cerca_z zocalo/public/recursos/cerca
node herramientas/retratos.mjs T/retratos_z zocalo/public/retratos 400
```

## Personas

**El visitante**, el que se ve desde atrás, es de volúmenes que se funden y ropa simulada:

```sh
python arte/comun/persona.py tela T/persona camisa      # y pantalon
python arte/comun/persona.py armar T/persona T/persona T/tex vivero      # y zocalo
node herramientas/empacar-persona.mjs T && node herramientas/ktx.mjs T/ktx_persona.json
HUMANOS=humanos/anny/data/mpfb2 python arte/comun/manos.py T/persona T/tex      # las manos con dedos, iguales en las dos tiendas
node herramientas/empacar-manos.mjs T && node herramientas/ktx.mjs T/ktx_manos.json
python arte/comun/andar.py      # el ciclo de andar; ver las opciones en el archivo
```

**La gente** (`asesora`, `cajero`, `cliente` y `clienta` en la tienda; `viverista`, `cobrador`, `vecino` y `vecina` en el vivero) parte de la malla base de MakeHuman, que viene dentro del paquete `anny`. Quién viste qué está en `VISTE`, dentro de `comun/ropa.py`:

```sh
export HUMANOS=humanos/anny/data/mpfb2
python arte/comun/gente.py cabeza asesora T/gente       # la cara; su foto va en la credencial
python arte/comun/ropa.py asesora polo T/gente          # una vez por prenda
python arte/comun/gente.py armar asesora T/gente T/tex
node herramientas/empacar-gente.mjs T zocalo asesora cajero cliente clienta
node herramientas/empacar-gente.mjs T vivero viverista=asesora cobrador=cajero vecino=cliente vecina=clienta
node herramientas/ktx.mjs T/ktx_gente_zocalo.json      # y ktx_gente_vivero.json
```

Los otros cuatro visitantes del vivero (`senor`, `senora`, `senorita` y `joven`) son los de la tienda, copiados con otro nombre: `cliente`, `clienta`, `asesora` y `cajero`. Si cambias esos cuerpos, copia de nuevo su `.bin` y sus texturas.

Quien visita lleva manos aparte (`comun/manos.py`), con un hueso por falange, porque en primera persona se ven a un palmo: al andar asoma la que va hacia delante, y al bajar la vista aparece el cuerpo, sin la cabeza (`motor/src/manos.ts` y `Persona.partes`). `motor/pruebas/manos.test.ts` comprueba que cuelguen, asomen de una en una y queden derechas.

Los rasgos, la edad y la talla de cada quien están en `PERSONAS`, dentro de `comun/gente.py`. Cada mano tiene tres huesos además de la muñeca (nudillos, puntas y pulgar) y cada codo uno que gira a medias, para que la manga no se parta. El ciclo de andar se anima en Blender (`comun/andar.py` deja sus curvas en `motor/src/andar.json`); dónde pisa cada pie, los giros y los gestos los calcula la web (`motor/src/persona.ts` y `motor/src/gente.ts`), que mide el bulto del tronco con ropa (`contorno.ts`) para que ningún brazo entre en él. Para juzgarlos, `herramientas/banco.ts` saca una tira de cuadros de cualquier persona; `motor/pruebas/andar.test.ts` comprueba que nadie se atraviese.

## La marca

El dibujo de cada marca está una sola vez para el arte, en `comun/marcas.py`: de ahí sale lo que va bordado en los uniformes, la gorra y la mochila, y lo impreso en el tapete de la mesa. En la web lo dibujan `vivero/src/ui/Marca.tsx` y `zocalo/src/marca.ts`.

Los dos letreros con volumen, la raíz de hierro del vivero y el cubo que gira en Al Cubo, se modelan con `comun/letreros.py`. Pide la letra de cada marca en un archivo `.ttf`:

```sh
python arte/comun/letreros.py raiz T/letreros/raiz.glb alegreya-sans-800.ttf
python arte/comun/letreros.py cubo T/letreros/cubo.glb archivo-800.ttf
node herramientas/empacar-letreros.mjs T
```

## Para revisar sin abrir la web

`ver_plantas.py`, `ver_cultivos.py`, `ver_piezas.py`, `ver_gente.py`, `ver_persona.py` y `ver_textura.py` sacan fotos de lo que se está haciendo. Cada uno explica sus opciones en la primera línea.

Dos revisores buscan fallos en los modelos:

```sh
python arte/vivero/cruces.py T/plantas T/entorno/entorno.glb T/entorno/entorno.json   # qué planta atraviesa qué cosa, y dónde
python arte/zocalo/cruces.py T/piezas T/tex/cajas.glb T/entorno_z/entorno.glb        # lo mismo en la tienda: piezas, cajas y repisas
node herramientas/reves.mjs T/piezas                                                  # caras que se ven por detrás: en la web serían agujeros
```

Con la web abierta en desarrollo, `herramientas/rojo.js` pinta esos agujeros de rojo; se pega en la consola y se pasea.
