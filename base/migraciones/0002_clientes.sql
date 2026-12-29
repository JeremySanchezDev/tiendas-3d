-- Quien compra desde su celular entra con otra clave: ve lo que queda y pide, sin abrir la caja. También se guarda solo su huella.
ALTER TABLE cajas ADD COLUMN vitrina TEXT;
CREATE UNIQUE INDEX cajas_por_vitrina ON cajas (vitrina);

-- Si hay que llevarlo a domicilio. La dirección no se guarda aquí.
ALTER TABLE ventas ADD COLUMN domicilio INTEGER NOT NULL DEFAULT 0 CHECK (domicilio IN (0, 1));
