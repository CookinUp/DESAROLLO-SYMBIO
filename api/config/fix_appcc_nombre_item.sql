-- Añadir columna nombre_item a appcc_registros
-- Esta columna guardará: especie (anisakis), producto (trazabilidad), verdura (desinfección), punto medición (cloro)
ALTER TABLE appcc_registros ADD COLUMN nombre_item VARCHAR(255) NULL AFTER codigo_equipo;

-- Verificar
SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'appcc_registros' AND COLUMN_NAME = 'nombre_item';
