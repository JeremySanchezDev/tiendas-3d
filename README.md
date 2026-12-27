# Dos tiendas en 3D

Dos webs que se recorren caminando y funcionan de principio a fin, en computadora y en celular.

**Retoño** es un vivero. Paseas entre las mesas, tomas una planta, la giras y aprendes de dónde viene, qué tiene de curioso cada parte y qué le pasa cuando le falta agua o le sobra sol. En el huerto se remueve la tierra, se siembra, se riega y se cosecha. Lo que elijas va en la carretilla hasta la caja y el pedido sale listo para enviar por WhatsApp.

**Zócalo** vende computadoras por piezas. Tomas las piezas de los estantes y armas la PC en la mesa; te avisa si algo no encaja y suma el total. Una clase de diez pasos enseña a armarla, la asesoría reconoce la PC que ya tienes y dice qué conviene cambiar primero, y se puede conversar con la gente de la tienda.

Son tiendas de demostración: marcas, precios y pagos son de práctica, y nada se cobra ni se envía a ningún servidor.

**Pruébalas:** [Retoño](https://jeremysanchezdev.github.io/tiendas-3d/retono/) y [Zócalo](https://jeremysanchezdev.github.io/tiendas-3d/zocalo/). Se publican solas con cada cambio en `main` ([publicar.yml](.github/workflows/publicar.yml)).

## Ponerlas en marcha

Hace falta [Node](https://nodejs.org) 22.12 o más nuevo.

```sh
npm install
npm run vivero     # http://127.0.0.1:5181
npm run zocalo     # http://127.0.0.1:5182
```

| Orden                                              | Qué hace                                                                                                                                                                   |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run construir`                                | Deja las dos webs listas para publicar en `salida/vivero` y `salida/zocalo`. Son archivos sueltos: sirve cualquier alojamiento estático, también dentro de una subcarpeta. |
| `npm run ver:vivero`, `npm run ver:zocalo`         | Muestra lo construido, en los puertos 5281 y 5282.                                                                                                                         |
| `npm run celular:vivero`, `npm run celular:zocalo` | Lo mismo, para verlo también en un celular con el mismo wifi: escribe en él la dirección «Network» que aparece.                                                            |
| `npm run pruebas`                                  | Pasa las pruebas.                                                                                                                                                          |
| `npm run tipos`                                    | Revisa los tipos.                                                                                                                                                          |
| `npm run formato`                                  | Da formato al código.                                                                                                                                                      |

## Cómo se usan

|                      | Computadora                                                                 | Celular                                                             |
| -------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Caminar              | Clic en el piso, o las teclas W A S D y las flechas (con Shift, más rápido) | Tocar el piso, o arrastrar desde la esquina de abajo a la izquierda |
| Mirar alrededor      | Arrastrar, o las teclas Q y E                                               | Arrastrar                                                           |
| Tomar algo           | Clic                                                                        | Tocar                                                               |
| Girarlo y acercarlo  | Arrastrar y la rueda                                                        | Arrastrar y pellizcar                                               |
| Verse desde atrás    | Botón «Vista», o la tecla V                                                 | Botón «Vista»                                                       |
| Salir de donde estés | Escape                                                                      | La equis                                                            |

En «Ajustes» se cambian la calidad de imagen, el sonido y el movimiento. Donde no hay 3D, las dos tiendas muestran su catálogo y se compra igual.

## Cómo está hecho

| Carpeta              | Qué hay                                                                                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `motor/`             | Lo común: cámara y paso, choques, rutas, física, materiales, sombras, la vitrina donde se gira un producto, pagos y ventanas.                                            |
| `vivero/`, `zocalo/` | Cada tienda. En `src/escena` está el 3D, en `src/ui` la interfaz, en `src/datos` los productos y lo que se cuenta de ellos, y en `src/tienda.ts` el estado que une todo. |
| `arte/`              | Los modelos y las texturas, escritos en Python. Ver [arte/README.md](arte/README.md).                                                                                    |
| `herramientas/`      | Comprimir modelos y texturas, y manejar un navegador para probar.                                                                                                        |

- **Modelos y texturas:** Python con Blender como biblioteca. Las hojas, los circuitos y los cuerpos se generan con código, a medida real, y la luz de cada sala se hornea ahí.
- **3D en el navegador:** three.js sobre WebGL 2, que hoy funciona en Chrome, Edge, Firefox y Safari. El motor de cada tienda no pasa por React: así la interfaz nunca frena un fotograma.
- **Física:** Rapier, escrito en Rust y compilado a WebAssembly. Mueve lo que llevas en la carretilla y en el carrito, la cosecha que sale de la tierra y las macetas y cajas sueltas que se empujan al pasar.
- **Interfaz:** React con Zustand, en TypeScript.
- **Construcción y pruebas:** Vite y Vitest.

### Por qué va fluido

- Cada modelo tiene tres niveles de detalle y las plantas de un mismo tipo se dibujan juntas.
- La luz indirecta viene calculada; solo el sol y lo que se mueve proyectan sombras en vivo.
- Las texturas van comprimidas en el formato de cada tarjeta gráfica. Las de cerca se bajan al tomar algo, se preparan fuera del hilo que dibuja y se sueltan al dejarlo.
- Cada equipo recibe una calidad según su tarjeta, su memoria y su pantalla. Si aun así se pierden fotogramas, baja la resolución de la escena, nunca la de los textos.
- Con poca batería, los navegadores [dibujan menos veces por segundo para ahorrar](https://developer.chrome.com/blog/memory-and-energy-saver-mode). La tienda lo reconoce y conserva la nitidez; al enchufar la laptop vuelve a 60.
- Todo lo que se verá después se dibuja una vez detrás de la pantalla de carga, para que nada se detenga a medio paseo.

### Si algo tarda o falla

- Con internet lento, la portada ofrece el catálogo, que ya funciona. Lo que agregues te espera en el carrito cuando la tienda abre.
- Si la conexión se corta mientras la tienda abre, lo que faltaba se vuelve a pedir solo. Si no regresa, lo dice y deja comprar sin 3D.
- Si el equipo suelta la gráfica, como pasa en un celular al volver de otra aplicación, la tienda se abre de nuevo con lo que ya habías elegido.
- Si falla la interfaz, la pantalla no queda vacía: lo dice, conserva lo elegido y deja comprar sin 3D.

## De dónde sale lo que se cuenta

Cada dato de una planta lleva su fuente, y en la tienda se puede abrir: están en [vivero/src/datos/conocer.ts](vivero/src/datos/conocer.ts). Las piezas reales a las que se parece cada pieza de Zócalo están en [zocalo/src/asesor/equivale.ts](zocalo/src/asesor/equivale.ts), y las guías de la clase en [zocalo/src/mesa/clase.ts](zocalo/src/mesa/clase.ts).

La asesoría lee la PC en el propio navegador: lo que escribes o pegas se guarda solo ahí. Conoce más de 1,400 procesadores, desde los de las PC viejas hasta los de 2026 ([zocalo/src/asesor/modelos.ts](zocalo/src/asesor/modelos.ts)), y más de 500 tarjetas gráficas ([zocalo/src/asesor/graficas.ts](zocalo/src/asesor/graficas.ts)). Si tu procesador no figura, lo reconoce por su familia y avisa que la nota es aproximada.

## Licencias de lo que se usa

Los modelos y las texturas son originales. Los cuerpos de las personas de Zócalo parten de la malla base de MakeHuman, de dominio público ([CC0](https://static.makehumancommunity.org/about/license.html)). El dibujo de la tela y la tinaja del vivero está inspirado en el kené, arte del pueblo shipibo-konibo. Las letras son [Alegreya Sans](https://fontsource.org/fonts/alegreya-sans) y [Archivo](https://fontsource.org/fonts/archivo), con licencia OFL.
