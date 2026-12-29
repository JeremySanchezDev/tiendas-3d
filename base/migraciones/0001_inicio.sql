-- La base de ventas de una tienda. Cada tienda tiene la suya, con estas mismas tablas.
-- El dinero va en céntimos y los momentos en milisegundos: enteros, sin redondeos.

-- Una caja por visitante. Nadie se registra: abre la suya quien tiene su clave, y aquí solo se guarda la huella de esa clave.
CREATE TABLE cajas (
  id INTEGER PRIMARY KEY,
  huella TEXT NOT NULL UNIQUE,
  version INTEGER NOT NULL DEFAULT 1,
  creada INTEGER NOT NULL,
  usada INTEGER NOT NULL
) STRICT;

-- Lo que queda de cada producto. El CHECK hace imposible vender lo que no hay, aunque dos equipos cobren a la vez.
CREATE TABLE existencias (
  caja INTEGER NOT NULL REFERENCES cajas (id) ON DELETE CASCADE,
  producto TEXT NOT NULL,
  quedan INTEGER NOT NULL CHECK (quedan BETWEEN 0 AND 999),
  PRIMARY KEY (caja, producto)
) STRICT, WITHOUT ROWID;

CREATE TABLE ventas (
  caja INTEGER NOT NULL REFERENCES cajas (id) ON DELETE CASCADE,
  numero TEXT NOT NULL,
  cuando INTEGER NOT NULL,
  canal TEXT NOT NULL CHECK (canal IN ('mostrador', 'web')),
  cliente TEXT NOT NULL,
  envio INTEGER NOT NULL CHECK (envio >= 0),
  total INTEGER NOT NULL CHECK (total >= 0),
  pago TEXT NOT NULL,
  detalle TEXT NOT NULL,
  cobrada INTEGER NOT NULL CHECK (cobrada IN (0, 1)),
  recibido INTEGER,
  estado TEXT NOT NULL CHECK (estado IN ('por-preparar', 'lista', 'entregada', 'anulada')),
  ejemplo INTEGER NOT NULL DEFAULT 0 CHECK (ejemplo IN (0, 1)),
  PRIMARY KEY (caja, numero)
) STRICT, WITHOUT ROWID;

CREATE TABLE renglones (
  caja INTEGER NOT NULL,
  numero TEXT NOT NULL,
  lugar INTEGER NOT NULL,
  producto TEXT NOT NULL,
  n INTEGER NOT NULL CHECK (n > 0),
  precio INTEGER NOT NULL CHECK (precio >= 0),
  PRIMARY KEY (caja, numero, lugar),
  FOREIGN KEY (caja, numero) REFERENCES ventas (caja, numero) ON DELETE CASCADE
) STRICT, WITHOUT ROWID;

-- Todo lo que entró y salió: el stock siempre se puede explicar.
CREATE TABLE movimientos (
  caja INTEGER NOT NULL REFERENCES cajas (id) ON DELETE CASCADE,
  orden INTEGER NOT NULL,
  cuando INTEGER NOT NULL,
  producto TEXT NOT NULL,
  n INTEGER NOT NULL CHECK (n <> 0),
  motivo TEXT NOT NULL CHECK (motivo IN ('venta', 'anulacion', 'compra', 'cosecha', 'merma')),
  venta TEXT,
  PRIMARY KEY (caja, orden)
) STRICT, WITHOUT ROWID;

-- Las órdenes ya cumplidas: si una llega dos veces por un corte de red, la segunda no cuenta.
CREATE TABLE cumplidas (
  caja INTEGER NOT NULL REFERENCES cajas (id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  cuando INTEGER NOT NULL,
  PRIMARY KEY (caja, id)
) STRICT, WITHOUT ROWID;
