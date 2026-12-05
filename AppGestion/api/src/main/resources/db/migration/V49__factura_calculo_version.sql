-- Versión de la fórmula del total de una factura final con anticipo.
-- 1 = ya emitida con la fórmula antigua (total = base + IVA − anticipo).
-- 2 = fórmula actual (total = base + IVA). Las filas nuevas salen con 2.
-- La clasificación de las existentes se hace una sola vez, aquí. El cálculo posterior lee la columna
-- y no vuelve a comparar importes (un redondeo o un total editado a mano no debe cambiar de fórmula).
ALTER TABLE facturas ADD COLUMN calculo_version INTEGER NOT NULL DEFAULT 2;

UPDATE facturas
SET calculo_version = 1
WHERE tipo_factura = 'FINAL_CON_ANTICIPO'
  AND importe_anticipo_descontado > 0.01
  AND ABS(total - (COALESCE(subtotal, 0) + COALESCE(iva, 0) - importe_anticipo_descontado)) <= 0.01;
