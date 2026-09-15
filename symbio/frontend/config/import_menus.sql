-- Importar menús de eventos del CSV
-- Todos pertenecen al cliente 1 (rafa.dasilva@cookinup.es)
-- Los restaurant_id se mapean por legacy_id

SET FOREIGN_KEY_CHECKS=0;

INSERT INTO menus_eventos (legacy_id, client_id, restaurant_id, business_client_id, created_by, nombre_evento, fecha_evento, n_personas, es_catering, coste_ingreso_comida, coste_ingreso_bebida, asignacion_bebidas, iva_alimentacion, iva_bebidas, descuento)
VALUES
(3,  1, (SELECT id FROM restaurants WHERE legacy_id=41 LIMIT 1), (SELECT id FROM business_clients WHERE legacy_id=6 LIMIT 1), 'ADMINISTRADOR', 'CENA Y ALMUERZO NAVIDAD Y NOCHE BUENA', '2024-12-24', 14, 1, 21, 50, 0, 10, 21, 4),
(6,  1, (SELECT id FROM restaurants WHERE legacy_id=41 LIMIT 1), (SELECT id FROM business_clients WHERE legacy_id=6 LIMIT 1), 'ADMINISTRADOR', 'MENUS NOCHE BUENA Y NAVIDAD 2024', '2024-12-24', NULL, 0, 20, 30, 6, 10, 21, 10),
(8,  1, (SELECT id FROM restaurants WHERE legacy_id=41 LIMIT 1), (SELECT id FROM business_clients WHERE legacy_id=6 LIMIT 1), 'ADMINISTRADOR', 'CENA TALLER EMPRESA UCRANIANA EN GRANADA', '2024-12-09', 32, 0, 20, 35, 0, 10, 21, 0),
(9,  1, (SELECT id FROM restaurants WHERE legacy_id=41 LIMIT 1), (SELECT id FROM business_clients WHERE legacy_id=6 LIMIT 1), 'ADMINISTRADOR', 'WORKSHOP PAELLAS LES ROCHES', '2024-12-05', 32, 0, 20, 35, 0, 10, 21, 0),
(10, 1, (SELECT id FROM restaurants WHERE legacy_id=62 LIMIT 1), (SELECT id FROM business_clients WHERE legacy_id=5 LIMIT 1), 'ADMINISTRADOR', 'MENÚ CENA NOCHEVIEJA 2025', '2025-12-31', 120, 0, 28, 35, 0, 10, 21, 0);

SET FOREIGN_KEY_CHECKS=1;
