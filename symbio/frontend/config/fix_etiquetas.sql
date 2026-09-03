-- Añadir campos de etiquetas a operativa_tareas
ALTER TABLE operativa_tareas
  ADD COLUMN lote VARCHAR(50) NULL AFTER notas,
  ADD COLUMN etiqueta_impresa TINYINT(1) NOT NULL DEFAULT 0 AFTER lote,
  ADD COLUMN etiqueta_cantidad INT NULL DEFAULT 1 AFTER etiqueta_impresa,
  ADD COLUMN etiqueta_fecha_impresion DATETIME NULL AFTER etiqueta_cantidad,
  ADD COLUMN caducidad_manual DATE NULL AFTER etiqueta_fecha_impresion;

-- Generar lotes para tareas completadas existentes (retroactivo)
UPDATE operativa_tareas 
SET lote = CONCAT(
  UPPER(SUBSTRING(MD5(CONCAT(operativa_id, '-', id)), 1, 3)),
  '-',
  DATE_FORMAT(COALESCE(hora_fin, NOW()), '%Y%m%d'),
  '-',
  LPAD(id, 4, '0')
)
WHERE estado = 'completado' AND lote IS NULL;
