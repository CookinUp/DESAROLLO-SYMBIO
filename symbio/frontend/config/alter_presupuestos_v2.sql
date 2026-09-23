-- ============================================================
-- MIGRACIÓN: Nuevos campos módulo Consultoría - Presupuestos
-- Ejecutar en phpMyAdmin sobre g302224_symbio_db (producción)
-- y g302224_symbio_dev (desarrollo)
-- Fecha: 22/09/2026
-- NOTA: Si alguna columna ya existe, ejecutar las líneas una a una
-- ============================================================

-- Nuevos campos en consultoria_presupuestos
ALTER TABLE consultoria_presupuestos
  ADD COLUMN alcance_servicio           TEXT NULL AFTER resumen_ejecutivo,
  ADD COLUMN contenido_propuesta        TEXT NULL AFTER alcance_servicio,
  ADD COLUMN condiciones_pago           VARCHAR(500) NULL AFTER condiciones,
  ADD COLUMN condiciones_calendario     VARCHAR(500) NULL AFTER condiciones_pago,
  ADD COLUMN condiciones_modificaciones VARCHAR(500) NULL AFTER condiciones_calendario,
  ADD COLUMN condiciones_validez        VARCHAR(500) NULL AFTER condiciones_modificaciones,
  ADD COLUMN condiciones_garantia       VARCHAR(500) NULL AFTER condiciones_validez;

-- Nuevo campo categoria en consultoria_presupuesto_detalle
ALTER TABLE consultoria_presupuesto_detalle
  ADD COLUMN categoria VARCHAR(100) NULL AFTER descripcion;