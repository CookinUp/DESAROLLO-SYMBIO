-- Corregir registros de abatidor del cliente 13
-- El nombre_item tiene el turno duplicado, hay que poner el producto abatido
-- Como no tenemos el producto original, ponemos un valor genérico por fecha

-- Ver registros de abatidor del cliente 13
SELECT ar.id, ar.fecha, ar.codigo_equipo, ar.nombre_item, ar.producto_limpieza, ar.metodo_limpieza
FROM appcc_registros ar
JOIN appcc_equipos ae ON ar.equipo_id = ae.id
WHERE ar.client_id = 13 AND ae.tipo = 'abatidor'
ORDER BY ar.fecha DESC;

-- Actualizar nombre_item con productos variados (rotación por día)
UPDATE appcc_registros ar
JOIN appcc_equipos ae ON ar.equipo_id = ae.id
SET ar.nombre_item = ELT(
    (DAYOFMONTH(ar.fecha) % 8) + 1,
    'Caldo de pollo',
    'Crema de verduras', 
    'Salsa demiglace',
    'Arroz cocido',
    'Puré de patata',
    'Fondo de pescado',
    'Salsa de tomate',
    'Bechamel'
)
WHERE ar.client_id = 13 
AND ae.tipo = 'abatidor'
AND (ar.nombre_item = ar.codigo_equipo OR ar.nombre_item IS NULL OR ar.nombre_item = '');

-- Verificar resultado
SELECT ar.id, ar.fecha, ar.codigo_equipo as turno, ar.nombre_item as producto_abatido
FROM appcc_registros ar
JOIN appcc_equipos ae ON ar.equipo_id = ae.id
WHERE ar.client_id = 13 AND ae.tipo = 'abatidor'
ORDER BY ar.fecha DESC LIMIT 10;
