-- Eliminar plantillas duplicadas (ids 14-26, mantener solo 1-13)
DELETE FROM `appcc_plantillas` WHERE id >= 14;

-- Verificar que quedan 13
SELECT COUNT(*) as total FROM `appcc_plantillas`;
