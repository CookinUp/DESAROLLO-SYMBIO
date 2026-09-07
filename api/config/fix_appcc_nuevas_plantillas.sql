-- ============================================================
-- NUEVAS PLANTILLAS APPCC
-- 1. Control de Anisakis (RD 1420/2006)
-- 2. Control de Desinfección de Verduras y Hortalizas
-- ============================================================

-- 1. ANISAKIS
INSERT INTO appcc_plantillas (nombre, tipo, temperatura_min, temperatura_max, periodicidad, descripcion, es_global)
SELECT 'Control de Anisakis', 'anisakis', -20.0, -18.0, 'a_demanda',
'Control de tratamiento por frío para eliminación de Anisakis. RD 1420/2006 y Reglamento CE 853/2004. Obligatorio para: pescado azul crudo o marinado (boquerones, sardinas, caballa, arenque, atún), cefalópodos crudos y salmón. Temperatura: ≤ -20°C durante mínimo 24h (congelador doméstico: -20°C/7 días). Registrar: especie, proveedor, fecha recepción, método (congelado en origen/propio), temperatura y tiempo.',
1
WHERE NOT EXISTS (SELECT 1 FROM appcc_plantillas WHERE tipo = 'anisakis' AND es_global = 1);

-- 2. DESINFECCIÓN DE VERDURAS Y HORTALIZAS
INSERT INTO appcc_plantillas (nombre, tipo, temperatura_min, temperatura_max, periodicidad, descripcion, es_global)
SELECT 'Desinfección de Verduras y Hortalizas', 'desinfeccion_verduras', NULL, NULL, 'diaria',
'Control del proceso de desinfección de verduras y hortalizas. Proceso: LAVADO (agua corriente) → DESINFECCIÓN (lejía alimentaria >70 ppm: 5ml/1L agua, >5 min) → ACLARADO (agua hasta ausencia de olor). Registrar: producto, hora, verificación de cada fase y responsable. Archivar registros 2 años (RD 3484/2000).',
1
WHERE NOT EXISTS (SELECT 1 FROM appcc_plantillas WHERE tipo = 'desinfeccion_verduras' AND es_global = 1);

SELECT id, nombre, tipo FROM appcc_plantillas WHERE tipo IN ('anisakis', 'desinfeccion_verduras');
