-- Limpiar datos de prueba del módulo APPCC Registros
-- Ejecutar en phpMyAdmin

-- 1. Eliminar cierres mensuales de prueba
DELETE FROM `appcc_cierres_mes`;

-- 2. Eliminar registros de control de prueba
DELETE FROM `appcc_registros`;

-- 3. Eliminar equipos de prueba
DELETE FROM `appcc_equipos`;

-- Verificar que todo está limpio
SELECT 'appcc_cierres_mes' as tabla, COUNT(*) as registros FROM appcc_cierres_mes
UNION ALL
SELECT 'appcc_registros', COUNT(*) FROM appcc_registros
UNION ALL
SELECT 'appcc_equipos', COUNT(*) FROM appcc_equipos;
