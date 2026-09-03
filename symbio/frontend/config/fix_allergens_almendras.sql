-- ============================================================
-- Asignar alérgeno FRUTOS DE CÁSCARA a productos de almendra/nuez sin alérgenos
-- Primero verificar el ID del alérgeno
-- ============================================================

-- Ver IDs de alérgenos disponibles
SELECT id, name FROM allergens ORDER BY sort_order;

-- Asignar frutos de cáscara (ajusta el allergen_id según el resultado anterior)
-- Productos de almendra sin alérgenos
INSERT IGNORE INTO product_allergens (product_id, allergen_id, contains, traces, may_contain)
SELECT p.id, 
    (SELECT id FROM allergens WHERE name LIKE '%c%scara%' OR name LIKE '%fruto%' LIMIT 1) as allergen_id,
    1, 0, 0
FROM products p
LEFT JOIN product_allergens pa ON pa.product_id = p.id 
    AND pa.allergen_id = (SELECT id FROM allergens WHERE name LIKE '%c%scara%' OR name LIKE '%fruto%' LIMIT 1)
WHERE (p.name LIKE '%almendra%' OR p.name LIKE '%nuez%' OR p.name LIKE '%nueces%' OR p.name LIKE '%pecan%' OR p.name LIKE '%pecana%')
AND pa.id IS NULL
AND p.is_active = 1;

-- Verificar resultado
SELECT p.name, COUNT(pa.id) as alergenos
FROM products p
LEFT JOIN product_allergens pa ON pa.product_id = p.id
WHERE p.name LIKE '%almendra%' OR p.name LIKE '%nuez%' OR p.name LIKE '%nueces%'
GROUP BY p.id, p.name
ORDER BY alergenos ASC;
