-- ============================================================
-- ACTUALIZACIÓN: Límite de restaurantes por plan y licencia
-- ============================================================

-- 1. Añadir max_restaurants a plans
ALTER TABLE plans ADD COLUMN IF NOT EXISTS max_restaurants INT NOT NULL DEFAULT 1 COMMENT '-1 = ilimitado';

-- 2. Añadir max_restaurants a licenses (override por licencia individual)
ALTER TABLE licenses ADD COLUMN IF NOT EXISTS max_restaurants INT NULL DEFAULT NULL COMMENT 'NULL = usar el del plan';

-- 3. Actualizar límites por plan
UPDATE plans SET max_restaurants = 1 WHERE code = 'demo';
UPDATE plans SET max_restaurants = 1 WHERE code = 'basico';
UPDATE plans SET max_restaurants = 1 WHERE code = 'empresa_basico';
UPDATE plans SET max_restaurants = -1 WHERE code = 'empresa_premium';

-- Ver resultado
SELECT code, name, max_restaurants FROM plans ORDER BY id;
