-- Actualizar productos con vat_rate NULL al valor por defecto 10%
UPDATE products SET vat_rate = 10 WHERE vat_rate IS NULL;

-- Verificar
SELECT COUNT(*) as productos_sin_iva FROM products WHERE vat_rate IS NULL;
