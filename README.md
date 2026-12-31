# Dos webs en 3D para aprender haciendo

<table align="center">
<tr>
<td align="center" valign="top" width="50%"><a href="https://jeremysanchezdev.github.io/tiendas-3d/raiz-cuadrada/"><img src="portada/raiz-cuadrada.webp" alt="Raíz Cuadrada: una viverista recibe entre mesas llenas de plantas" width="100%" /></a><br><b><a href="https://jeremysanchezdev.github.io/tiendas-3d/raiz-cuadrada/">Entrar a Raíz Cuadrada</a></b><br>Vivero para aprender a cuidar plantas.</td>
<td align="center" valign="top" width="50%"><a href="https://jeremysanchezdev.github.io/tiendas-3d/al-cubo/"><img src="portada/al-cubo.webp" alt="Al Cubo: una asesora recibe en una tienda de computadoras" width="100%" /></a><br><b><a href="https://jeremysanchezdev.github.io/tiendas-3d/al-cubo/">Entrar a Al Cubo</a></b><br>Tienda para aprender a armar una computadora.</td>
</tr>
</table>

Se recorren caminando y funcionan de principio a fin, en computadora y en celular. Cada una enseña algo, y arriba a la izquierda se ve siempre cuánto falta.

**Raíz Cuadrada** es un vivero para aprender a cuidar plantas. Paseas entre las mesas, tomas una, la giras y ves de dónde viene, qué tiene de curioso cada parte y qué le pasa cuando le falta agua o le sobra sol. En la chacra se camina sobre la tierra de tres regiones, Cañete en la costa, Andahuaylas en la sierra y Chanchamayo en la selva: se abre el hoyo con la lampa, se siembra, se riega por surcos, se cosecha y la canasta se paga en la caja. La gente del vivero conversa y aconseja.

**Al Cubo** es una tienda de computadoras para aprender a armar una PC. Las piezas son modelos reales, con las cifras de la ficha de su fabricante. Conoces qué hace cada una, tomas una clase de diez pasos y armas la tuya en la mesa: te avisa si algo no encaja y, si todo está bien, enciende. La asesoría reconoce la PC que ya tienes y dice qué conviene cambiar primero.

**Se compra y se vende.** Cada tienda tiene su propio sistema de ventas ([Raíz Cuadrada](https://jeremysanchezdev.github.io/tiendas-3d/raiz-cuadrada/ventas/), [Al Cubo](https://jeremysanchezdev.github.io/tiendas-3d/al-cubo/ventas/)), y se puede estar a los dos lados del mostrador. Como cliente, el pedido descuenta lo que queda de cada producto y llega al sistema. Con «Vender» pasas detrás de la caja: vienen clientes, tocas lo que traen para sumarlo, aconsejas a quien no sabe qué llevar, cobras, das vuelto y entregas los pedidos de la web, incluido el tuyo.

Mientras paseas, los clientes también compran por su cuenta: toman algo del estante, hacen cola, lo pagan en la caja y salen con él por la puerta. Esa venta entra al mismo sistema y descuenta existencias, así que se puede dejar la tienda abierta en una pestaña, el sistema en otra, y verlas llegar.

El carrito y la carretilla solo hacen falta si quieres comprar: sin ellos se pasea con las manos libres. Los pagos son de práctica: nada se cobra, y tu nombre y tu dirección no salen del navegador. Los precios son de referencia en Perú, de diciembre de 2026: unos salen de lo que mostraban tiendas peruanas y otros son estimados. Cambian con el tiempo; para ponerlos al día se edita un solo archivo por tienda, `src/datos/precios.ts`. Es un proyecto sin relación con las marcas que aparecen; las formas 3D de sus piezas son aproximadas.

Las dos webs se publican solas con cada cambio en `main` ([publicar.yml](.github/workflows/publicar.yml)).

## Por qué existe

Una tienda en línea suele ser una lista de fotos, y ahí no se aprende a cuidar una planta ni se entiende por qué dos piezas no encajan. Estas dos webs prueban otra cosa: que recorrer, tocar y equivocarse sin costo enseñe antes de comprar, y que detrás haya un negocio que funcione, con catálogo, existencias, caja, pedidos y reportes. También son un reto de desarrollo completo, del modelo 3D a la caja, con una regla: que vaya a 60 cuadros por segundo en una laptop sin tarjeta de video dedicada.

## Ponerlas en marcha

Hace falta [Node](https://nodejs.org) 22.13 o más nuevo.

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

|                        | Computadora                                                                 | Celular                                                             |
| ---------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Caminar                | Clic en el piso, o las teclas W A S D y las flechas (con Shift, más rápido) | Tocar el piso, o arrastrar desde la esquina de abajo a la izquierda |
| Mirar alrededor        | Arrastrar, o las teclas Q y E                                               | Arrastrar                                                           |
| Tomar algo             | Clic                                                                        | Tocar                                                               |
| Girarlo y acercarlo    | Arrastrar y la rueda                                                        | Arrastrar y pellizcar                                               |
| Verse desde atrás      | Botón «Vista», o la tecla V                                                 | Botón «Vista»                                                       |
| Tomar o dejar el carro | Botón «Tomar carrito» o «Tomar carretilla», o la tecla C                    | El mismo botón                                                      |
| Salir de donde estés   | Escape                                                                      | La equis                                                            |

En «Ajustes» se cambian la calidad de imagen, el sonido y el movimiento. Donde no hay 3D, las dos tiendas muestran su catálogo y se compra igual.

## Cómo está hecho

| Carpeta              | Qué hay                                                                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `motor/`             | Lo común: cámara y paso, choques, rutas, física, materiales, sombras, la vitrina donde se gira un producto, pagos, ventas y ventanas.                                                |
| `vivero/`, `zocalo/` | Raíz Cuadrada y Al Cubo. En `src/escena` está el 3D, en `src/ui` la interfaz, en `src/datos` los productos y lo que se cuenta de ellos, y en `src/tienda.ts` el estado que une todo. |
| `arte/`              | Los modelos y las texturas, escritos en Python. Ver [arte/README.md](arte/README.md).                                                                                                |
| `cerebro/`           | Opcional: el servicio que responde con inteligencia artificial.                                                                                                                      |
| `base/`              | El servicio de ventas y su base de datos: uno por tienda.                                                                                                                            |
| `herramientas/`      | Comprimir modelos y texturas, y manejar un navegador para probar.                                                                                                                    |

- **Modelos y texturas:** Python con Blender como biblioteca. Las hojas, los circuitos y los cuerpos se generan con código, a medida real, y la luz de cada sala se hornea ahí.
- **3D en el navegador:** three.js sobre WebGL 2, que hoy funciona en Chrome, Edge, Firefox y Safari. El motor de cada tienda no pasa por React: así la interfaz nunca frena un fotograma.
- **Física:** Rapier, escrito en Rust y compilado a WebAssembly. Mueve lo que llevas en la carretilla y en el carrito, la cosecha que sale de la tierra y las macetas y cajas sueltas que se empujan al pasar.
- **Interfaz:** React con Zustand, en TypeScript.
- **Construcción y pruebas:** Vite y Vitest.

### El sistema de ventas

Está en `motor/src/ventas` y no sabe nada del 3D, ni de plantas, ni de computadoras: cada tienda le pasa sus productos y sus colores, y guarda sus ventas aparte. Por eso la misma interfaz se usa dentro de la caja 3D y en su propia página, `/ventas/`.

- **Todo pasa por un libro.** Vender, reservar, entregar, anular y reponer son operaciones que se aplican enteras o no se aplican. Así no se vende lo que ya no queda y anular devuelve lo reservado.
- **Cuatro partes:** cobrar, pedidos por preparar y entregar, productos con sus existencias, y ventas con lo vendido por día, lo que más sale y cómo pagan.
- **Cada producto tiene su QR**, en el estante 3D, en su ficha y en una hoja de etiquetas para imprimir. Es un enlace: la cámara de cualquier celular abre ese producto con su foto, su precio y el botón de compra, sin esperar al 3D. En la caja, un lector de códigos lo pasa a la cuenta, aunque el teclado esté en español y cambie los signos del enlace.
- **Primero se guarda en el navegador**, con ventas de ejemplo para que nada empiece vacío, y lo que se hace en una pestaña aparece en las demás. Así la pantalla nunca espera a la red.
- **Después viaja a la base de datos de la tienda**, si está configurada. La misma caja se abre en otro equipo con un código QR: lo que se vende en el celular aparece en la computadora.
- **En Raíz Cuadrada el celular también está dentro de la tienda.** Con Q se saca, se escanean los productos y se paga con la app; en la caja solo se muestra el código, y quien atiende comprueba en el sistema de ventas que lo que se lleva coincide. Los demás clientes hacen lo mismo, y la lista se puede pasar a la app de verdad.
- **Los clientes compran desde su celular.** Con otro código QR, que se puede poner a la vista, la app de cada tienda ([Raíz Cuadrada](https://github.com/JeremySanchezDev/raiz-cuadrada-app), [Al Cubo](https://github.com/JeremySanchezDev/al-cubo-app)) ve lo que queda y hace pedidos, pero no abre la caja ni ve lo vendido. El pedido llega a la tienda 3D: quien atiende lo prepara, se camina hasta el mostrador y se recoge.
- **El turno en la caja** es otra pieza aparte (`turno.ts`): decide quién viene, qué trae y qué pide, y el 3D solo lo representa. En Al Cubo nadie trae piezas que no encajan, y si recomiendas una que no va con su equipo, el cliente te dice por qué con las mismas reglas de la mesa de armado.

### La base de datos

Cada tienda tiene la suya, en [Cloudflare D1](https://developers.cloudflare.com/d1/), con su propio servicio delante. Son independientes: si una cae o se borra, la otra ni se entera. Las dos usan el mismo código (`base/servicio.ts`) y las mismas tablas (`base/migraciones/`).

- **Las reglas están escritas una vez.** El servicio cumple cada orden con el mismo `cumplir()` que usa el navegador, y las tablas repiten lo esencial: con `CHECK (quedan BETWEEN 0 AND 999)` no se vende lo que no hay, aunque dos equipos cobren a la vez.
- **Una venta se escribe entera o no se escribe.** El stock, la venta, sus renglones y el movimiento van en una sola transacción, que solo pasa si nadie cambió la caja en medio. Si alguien se adelantó, se vuelve a leer y se intenta otra vez.
- **Sin conexión se sigue vendiendo.** Las órdenes esperan en una cola y salen al volver. Cada una lleva su identificador: si la respuesta se pierde y se manda de nuevo, cuenta una vez.
- **Nadie se registra.** Cada visitante tiene su caja y una clave al azar que solo está en su navegador; la base guarda la huella de esa clave, no la clave. Una caja que nadie abre en dos meses se borra sola.
- **Dos claves.** La de la caja lo permite todo. La de clientes sale de ella con SHA-256, así que desde la segunda no se llega a la primera: solo deja ver existencias, pedir y saber cómo va un pedido propio. El precio, el envío y el total los pone el servicio.
- **Lo personal no sube.** El nombre, la dirección, la nota y la forma de pago que alguien escribe al comprar se quedan en su navegador, y el servicio los descarta aunque se los manden.

Las pruebas corren sobre SQLite de verdad, con cortes de red y dos equipos vendiendo la última unidad. Para ponerla en marcha, una vez por tienda (`raiz-cuadrada` y `al-cubo`):

```sh
npx wrangler login
npx wrangler d1 create raiz-cuadrada                  # el database_id que da va en base/raiz-cuadrada.jsonc
npx wrangler d1 migrations apply raiz-cuadrada --remote --config base/raiz-cuadrada.jsonc
npm run base
npx wrangler deploy --config base/raiz-cuadrada.jsonc
```

La dirección se guarda como variable `VITE_VENTAS` en los ajustes de Actions, con `{tienda}` en el lugar del nombre. Sin ella, todo queda en el navegador. Si cambian los productos o los precios, se repiten los dos últimos pasos.

### Por qué va fluido

- Cada modelo tiene tres niveles de detalle y las plantas de un mismo tipo se dibujan juntas.
- La luz indirecta viene calculada; solo el sol y lo que se mueve proyectan sombras en vivo.
- Las texturas van comprimidas en el formato de cada tarjeta gráfica. Las de cerca se bajan al tomar algo, se preparan fuera del hilo que dibuja y se sueltan al dejarlo.
- Cada equipo recibe una calidad según su tarjeta, su memoria y su pantalla. Si aun así se pierden fotogramas, baja la resolución de la escena, nunca la de los textos.
- Con poca batería, los navegadores [dibujan menos veces por segundo para ahorrar](https://developer.chrome.com/blog/memory-and-energy-saver-mode). La tienda lo reconoce y conserva la nitidez; al enchufar la laptop vuelve a 60.
- Todo lo que se verá después se dibuja una vez detrás de la pantalla de carga, para que nada se detenga a medio paseo.

### Preguntarles a las personas

A cualquiera de la tienda se le puede escribir una pregunta. Responde con lo que la propia tienda sabe: fichas, cuidados, pasos de armado y precios. Eso ocurre dentro del navegador, sin costo ni conexión.

En la web publicada contesta el servicio de `cerebro/`. Corre en [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/), de Cloudflare, dentro de su cuota gratis diaria, con un modelo titular y dos suplentes por si falla o Cloudflare lo retira. Cuando se cansan, tardan o se acaba la cuota, cada persona da su excusa una vez y sigue contestando con lo que sabe; la cuota se renueva cada día. El papel de cada persona se fija en el servicio, que solo atiende a estas dos webs, limita las preguntas por minuto y descarta lo que no es del tema.

```sh
npm run cerebro
npx wrangler login
npx wrangler deploy --config cerebro/wrangler.jsonc
```

La dirección que devuelve está guardada como variable `VITE_CEREBRO` en los ajustes de Actions del repositorio. Si cambian los datos de una tienda, hay que repetir el primer y el último paso para que la inteligencia artificial también los conozca.

### Si algo tarda o falla

- Con internet lento, la portada ofrece el catálogo, que ya funciona. Lo que agregues te espera en el carrito cuando la tienda abre.
- Si la conexión se corta mientras la tienda abre, lo que faltaba se vuelve a pedir solo. Si no regresa, lo dice y deja comprar sin 3D.
- Si el equipo suelta la gráfica, como pasa en un celular al volver de otra aplicación, la tienda se abre de nuevo con lo que ya habías elegido.
- Si falla la interfaz, la pantalla no queda vacía: lo dice, conserva lo elegido y deja comprar sin 3D.

## De dónde sale lo que se cuenta

Cada dato de una planta lleva su fuente, y en la tienda se puede abrir: están en [vivero/src/datos/conocer.ts](vivero/src/datos/conocer.ts). Las piezas de Al Cubo y sus medidas están en [zocalo/src/datos/productos.ts](zocalo/src/datos/productos.ts), y las guías de la clase en [zocalo/src/mesa/clase.ts](zocalo/src/mesa/clase.ts).

La asesoría lee la PC en el propio navegador: lo que escribes o pegas se guarda solo ahí. Conoce más de 1,400 procesadores, desde los de las PC viejas hasta los de 2026 ([zocalo/src/asesor/modelos.ts](zocalo/src/asesor/modelos.ts)), y más de 500 tarjetas gráficas ([zocalo/src/asesor/graficas.ts](zocalo/src/asesor/graficas.ts)). Si tu procesador no figura, lo reconoce por su familia y avisa que la nota es aproximada.

## Licencias de lo que se usa

Los modelos y las texturas son originales. Los cuerpos de las personas parten de la malla base de MakeHuman, de dominio público ([CC0](https://static.makehumancommunity.org/about/license.html)). El dibujo de la tela y la tinaja del vivero está inspirado en el kené, arte del pueblo shipibo-konibo. Las letras son [Alegreya Sans](https://fontsource.org/fonts/alegreya-sans) y [Archivo](https://fontsource.org/fonts/archivo), con licencia OFL.
