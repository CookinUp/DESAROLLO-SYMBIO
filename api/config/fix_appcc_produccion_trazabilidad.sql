-- Añadir tipos al ENUM de appcc_equipos (incluye todos los tipos nuevos)
ALTER TABLE appcc_equipos 
MODIFY COLUMN tipo ENUM(
  'camara_refrigerada','camara_congelacion','freidora','bano_maria','abatidor',
  'horno','plancha','agua','superficie','utensilio','aceite','plaga','personal',
  'trazabilidad','otro','agua_cloro','lavavajillas','recepcion','servicio',
  'anisakis','desinfeccion_verduras','produccion'
) NOT NULL DEFAULT 'otro';

-- Plantilla Trazabilidad
INSERT INTO appcc_plantillas (nombre, tipo, temperatura_min, temperatura_max, periodicidad, descripcion, es_global)
SELECT 'Control de Trazabilidad', 'trazabilidad', NULL, NULL, 'a_demanda',
'Registro de trazabilidad de materias primas y productos. Reglamento CE 178/2002. Registrar: producto, proveedor, nº albarán/lote, cantidad, temperatura de recepción y estado de conformidad. Foto de etiqueta recomendada. Archivar 5 años.',
1
WHERE NOT EXISTS (SELECT 1 FROM appcc_plantillas WHERE tipo = 'trazabilidad' AND es_global = 1);

-- Plantilla Producción
INSERT INTO appcc_plantillas (nombre, tipo, temperatura_min, temperatura_max, periodicidad, descripcion, es_global)
SELECT 'Control de Producción', 'produccion', NULL, NULL, 'a_demanda',
'Registro de control de producción y trazabilidad. CE 852/2004. Registrar: producto fabricado, lote final, cantidad, fecha caducidad, materias primas utilizadas con sus lotes, parámetros de proceso y PCC. Archivar 2 años.',
1
WHERE NOT EXISTS (SELECT 1 FROM appcc_plantillas WHERE tipo = 'produccion' AND es_global = 1);

SELECT id, nombre, tipo FROM appcc_plantillas WHERE tipo IN ('trazabilidad', 'produccion');
