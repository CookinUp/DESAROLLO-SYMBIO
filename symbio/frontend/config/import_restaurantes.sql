SET FOREIGN_KEY_CHECKS=0;

-- Tipos de espacio
INSERT IGNORE INTO space_types (legacy_id, name, sort_order) VALUES
(1,'SALA',1),
(2,'COCINA',2),
(3,'ALMACÉN SALA',3),
(4,'ALMACÉN COCINA',4),
(5,'BAÑO CLIENTES',5),
(6,'VESTUARIOS',6),
(7,'BAÑOS STAFF',7),
(8,'ALMACÉN QUÍMICOS',8),
(9,'PATIO COCINA',9),
(10,'TERRAZA',10),
(11,'SIN DEFINIR',11);

-- Servicios SYMBIO
INSERT IGNORE INTO services (legacy_id, client_id, name, description, default_vat_rate) VALUES
(1, 1, 'CREACIÓN CARTA', NULL, 0.21),
(2, 1, 'ASESORAMIENTO ESCANDALLOS', NULL, 0.21),
(3, 1, 'ASESORAMIENTO APPCC', NULL, 0.21),
(4, 1, 'ASESORÍA COMPLETA', NULL, 0.21),
(5, 1, 'FORMACIÓN IN SITU (PRECIO POR HORA)', NULL, 0.21),
(6, 1, 'SEGUIMIENTO OPERACIONES (PRECIO POR DÍA)', NULL, 0.21),
(7, 1, 'CREACIÓN DE FICHAS TÉCNICAS', NULL, 0.21),
(8, 1, 'ASESORAMIENTOS IN SITU (PRECIO POR HORA)', NULL, 0.21),
(9, 1, 'CREACIÓN CARTA POSTRES', NULL, 0.21),
(10, 1, 'ELABORACIÓN DE POSTRES (POR PERSONA)', NULL, 0.21),
(11, 1, 'ELABORACIÓN DE TARTAS (POR KILO)', NULL, 0.21),
(12, 1, 'FORMACIÓN IN SITU DEL PERSONAL', NULL, 0.21),
(13, 1, 'OPERACIONES DE SEGUIMIENTO Y CONTROL (PRECIO POR HORA)', NULL, 0.21),
(14, 1, 'ELABORACIÓN DE MENÚS PARA EVENTOS', NULL, 0.21),
(15, 1, 'MENÚ (PRECIO POR PERSONA)', NULL, 0.21);

-- Clientes de asesoría
INSERT IGNORE INTO business_clients (legacy_id, client_id, nif, name, address, postal_code, city, province, country, phone, email, website, contact_name, contact_role, contact_phone, contact_email, payment_method, applies_vat, vat_rate, notes, created_by) VALUES
(5, 1, 'B-16855975', 'MANAGEMENT MULTIGESTIÓN GRUPO METRO', 'AVENIDA RICARDO SORIANO, 5-PISO 2 D', '110965.0', 'Marbella', 'Málaga', 'ESPAÑA', '(+0034) 951 000 000', NULL, '#https://www.metrogrupo.com/es#', 'DANIEL CHEF EJECUTIVO', 'CHEF EJECUTIVO', '(0034) 629 489 420', NULL, 'EFECTIVO;TRANSFERENCIA', 0, 0.0, NULL, 'ADMINISTRADOR'),
(10, 1, 'Ñ-11111111', 'PRUEBA 3', 'EEEEEEEEE', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 1, 0.21, NULL, 'ADMINISTRADOR');

-- Restaurantes (license_id=1, client_id=1)
INSERT IGNORE INTO restaurants (legacy_id, uuid, client_id, license_id, name, company_name, address, postal_code, city, province, country, phone, email, website, contact_name, contact_phone, contact_role, description, sala_m2, cocina_m2, terraza_m2, otros_m2, m2_total, m2_per_diner, capacity_diners, m2_per_chef, capacity_chefs, created_by) VALUES
(14, '910e82d9-5782-49cb-b08e-f9b66a9b2fe7', 1, 1, 'SABINE BEACH', 'MANAGEMENT MULTIGESTIÓN GRUPO METRO', 'A7 SALIDA KM 189,6, PLAYA REAL ZARAGOZA, C/ ATENEA S/N', '29604', 'Marbella', 'Málaga', 'España', '(0034) 952 834 554', NULL, 'https://aquitequierover.com/', 'DANIEL', '(0034) 629 489 420', 'CHEF EJECUTIVO', NULL, 120.0, 60.0, 100.0, 0.0, 280.0, 1.1, 200, 3.4, 17, 'ADMINISTRADOR'),
(41, '99e45a64-1561-4d25-b3ee-0de590e20f5f', 1, 1, 'COOKIN''UP SERVICIOS GASTRONÓMICOS', 'COOKIN''UP SERVICIOS GASTRONÓMICOS', 'C/MÁLAGA 40,1ºA', '29110', 'MONDA', 'MÁLAGA', 'España', '(0034) 620 874 431', 'rafa.dasilva@cookinup.es', 'https://cookinup.es', 'RAFA DA SILVA', '(0034) 620 874 431', 'CEO', 'Rafa da Silva e Isa Villalobos, un equipo en lo familiar y en lo profesional que suman entre los dos más de 40 años de experiencia en el mundo de la cocina profesional. Rafa está a cargo de la dirección gastronómica, Isa se ocupa de la parte golosa, repsotería, pastelería y cocina dulce.

Ponemos al día tus escandallos e inventarios para garantizar la rentabilidad de tu negocio y creamos para tí una oferta gastronómica personalizada y sostenible

En Cookin’Up no solo te ayudamos en lo que a cartas y menús se refiere, también colaboramos con empresas solventes que te asesorarán en cuestiones de IT y digitalización de tu negocio y te asesoramos en el diseño y organizaión de tu cocina.', 25.0, 10.0, NULL, 35.0, 35.0, 5.0, NULL, 5.0, 2, 'ADMINISTRADOR'),
(42, '5348c9d1-7d91-4e50-b3fa-a01afa0bf162', 1, 1, 'RESTAURANTE BAALBAK', 'BERNARD RESTAURANTE BAALBAK', 'Paseo Benabolá, Bloque 15 - Local 6 Puerto Banús Marbella - Spain', '29660', 'Marbella', 'Málaga', 'España', NULL, 'info@baalbakmarbella.com', 'https://www.baalbakmarbella.com', 'BERNARD', '(0034) 630 201 833', 'PROPIETARIO', NULL, 45.0, 50.0, 130.0, 10.0, 235.0, 1.2, 145, 4.5, 11, 'ADMINISTRADOR'),
(46, 'e615c54f-89d0-4e7a-833a-edf4acfed8ad', 1, 1, 'EL HORMIGUERO TEATINOS', 'HORMIGUERO RESTAURACION S.L.', 'AVENIDA PLUTARCO, 24 - LOC 1', '29010', 'Málaga', 'Málaga', 'España', '(0034) 951 287 176', NULL, 'https://elhormiguerotapas.es/', 'TONY', '(0034) 687 006 265', 'PROPIETARIO', 'RESTAURANTE DE NUEVA APERTURA EN ZONA TEATINOS, AVDA. PLUTARCO. ZONA DE EXPANSIÓN URBANA DE LA CIUDAD DE MÁLAGA CERCA DE LA UNIVERSIDAD Y LOS JUZGADOS, ES TAMBIÉN UNA ZONA RESIDENCIAL DE ALTA AFLUENCIA DE PERSONAS.
RESTAURANTE DE CORTE INFORMAL PARA TOMAR ALGO CON FAMILIA O AMIGOS QUE NECESITA DE UNA CARTA DINÁMICA SIN EXCESIVA ELABORACIÓN PARA NO SOBRECARGAR DE PERSONAL LA COCINA DEL ESTABLECIMIENTO Y CON UN TIQUE QUE NO DEBE SUPERAR 30€/PAX. POR LOS QUE ES RECOMENDABLE OFRECER ESTOS PLATOS PARA COMPARTIR.', 58.0, 15.0, 45.0, 0.0, 118.0, 1.0, 103, 4.0, 3, 'ADMINISTRADOR'),
(60, 'ad711759-01ec-4775-9267-110186dd366e', 1, 1, 'ALBERT´S CABOPINO', 'MANAGEMENT MULTIGESTIÓN GRUPO METRO', NULL, NULL, NULL, NULL, 'España', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 120.0, 80.0, 0.0, 0.0, 200.0, 1.2, 100, 3.5, 22, 'ADMINISTRADOR'),
(62, '1e4b6ad4-4578-4833-a1ba-34d80437ccfe', 1, 1, 'LEONE PUERTO BANÚS', 'MANAGEMENT MULTIGESTIÓN GRUPO METRO', NULL, NULL, NULL, NULL, 'España', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 97.0, 62.0, 40.0, 0.0, 0.0, 1.2, 114, 3.5, 17, 'ADMINISTRADOR'),
(65, '1b81d1ff-0566-4072-8af9-2d41f8b030e6', 1, 1, 'MAX BEACH', 'MANAGEMENT MULTIGESTIÓN GRUPO METRO', NULL, NULL, NULL, NULL, 'España', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0.0, 0.0, 0.0, 0.0, 0.0, 1.2, 0, 3.5, 0, 'ADMINISTRADOR'),
(67, '58cd44ca-d76e-43f1-8c66-13c19566219b', 1, 1, 'CIBO', 'MANAGEMENT MULTIGESTIÓN GRUPO METRO', NULL, NULL, NULL, NULL, 'España', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 1.0, 1.0, 1.0, 1.0, 1.0, 1.2, 1, 3.5, 0, 'ADMINISTRADOR'),
(69, '4378b957-626d-456d-bf95-07b4f47ad2e3', 1, 1, 'JACK''S SMOKE HOUSE', 'MANAGEMENT MULTIGESTIÓN GRUPO METRO', 'PUERTO BANUS', '29660', 'Marbella', 'Málaga', 'España', NULL, NULL, 'https://www.jacks-smokehouse.com/', NULL, NULL, NULL, NULL, 1.0, 1.0, 1.0, 1.0, 1.0, 1.2, 1, 3.5, 0, 'ADMINISTRADOR'),
(72, '131f777a-f1ea-4646-953d-a3c3b3ce4350', 1, 1, 'NAVE DE ENVASADO Y ETIQUETADO DE PRONAXA', 'PRONAXA TECNOALIMENTARIA S.L.', 'CTRA BENAMARGOSA Km 06 - AVENIDA DE LA INNOVACION (VELEZ-MALAGA).', '29700', 'VÉLEZ-MÁLAGA', 'Málaga', 'España', '(0034) 609 082 967', NULL, NULL, NULL, NULL, NULL, NULL, 1.0, 3000.0, 1.0, 0.0, 0.0, 1.2, 1, 1.0, 3000, 'ADMINISTRADOR'),
(78, '45b5dd08-d67c-4eab-8f43-80050790d039', 1, 1, 'RESTAURANTE AURA', 'ODISEA SOLYMAR SL', 'TALUD DE TORREMUELLE, BENALMADENA', '29639', 'Benalmadena, Pueblo', 'Málaga', 'España', NULL, NULL, NULL, 'DAVID ANDRADES', '(0034) 620 866 706', 'PROPIETARIO', NULL, 1.0, 1.0, 1.0, 1.0, 1.0, 1.2, 1, 3.5, 0, 'ADMINISTRADOR'),
(79, 'bee19259-3b64-4d6a-b733-e6ee95032389', 1, 1, 'FRANCESCA GASTROBAR', 'CARLOS SCONZA', 'C/ AVA GARDNER 17', '29620', 'Torremolinos', 'Málaga', 'España', '(0034) 608 316 789', NULL, NULL, 'CARLOS SCONZA', '(0034) 608 316 789', 'PROPIETARIO', NULL, 1.0, 1.0, 1.0, 1.0, 1.0, 1.2, 1, 3.5, 0, 'ADMINISTRADOR');

-- Espacios de restaurante
INSERT IGNORE INTO restaurant_spaces (legacy_id, restaurant_id, space_type_id, name, m2, assignable) VALUES
(24, (SELECT id FROM restaurants WHERE legacy_id=14 LIMIT 1), 1, 'PRINCIPAL', 120.0, 0),
(25, (SELECT id FROM restaurants WHERE legacy_id=14 LIMIT 1), 10, 'PRINCIPAL', 100.0, 0),
(26, (SELECT id FROM restaurants WHERE legacy_id=14 LIMIT 1), 2, 'PRINCIPAL', 45.0, 0),
(27, (SELECT id FROM restaurants WHERE legacy_id=14 LIMIT 1), 6, NULL, 0.0, 1),
(47, (SELECT id FROM restaurants WHERE legacy_id=60 LIMIT 1), 1, 'SALA ALBERT''S', 120.0, 0),
(48, (SELECT id FROM restaurants WHERE legacy_id=60 LIMIT 1), 2, 'PRINCIPAL', 80.0, 0),
(49, (SELECT id FROM restaurants WHERE legacy_id=60 LIMIT 1), 10, 'NO HAY', 0.0, 0),
(50, (SELECT id FROM restaurants WHERE legacy_id=60 LIMIT 1), 11, NULL, 0.0, 1),
(51, (SELECT id FROM restaurants WHERE legacy_id=62 LIMIT 1), 1, 'SALA LEONE', 97.0, 0),
(52, (SELECT id FROM restaurants WHERE legacy_id=62 LIMIT 1), 2, 'PRINCIPAL', 62.0, 0),
(53, (SELECT id FROM restaurants WHERE legacy_id=62 LIMIT 1), 10, 'PRINCIPA', 40.0, 0),
(54, (SELECT id FROM restaurants WHERE legacy_id=62 LIMIT 1), 11, NULL, 0.0, 1),
(55, (SELECT id FROM restaurants WHERE legacy_id=14 LIMIT 1), 7, NULL, 3.0, 1),
(56, (SELECT id FROM restaurants WHERE legacy_id=80 LIMIT 1), 2, 'PRINCIPAL', 30.0, 0),
(57, (SELECT id FROM restaurants WHERE legacy_id=80 LIMIT 1), 1, 'PRINCIPAL', 120.0, 0);

-- Cobros/Pagos realizados
INSERT IGNORE INTO payments (legacy_id, client_id, business_client_id, service_name, quantity, unit_price, subtotal, vat_rate, vat_amount, total, is_paid) VALUES
(4, 1, NULL, NULL, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0),
(5, 1, (SELECT id FROM business_clients WHERE legacy_id=8 LIMIT 1), 'ASESORAMIENTOS IN SITU (PRECIO POR HORA)', 3.0, 75.0, 225.0, 0.0, 0.0, 225.0, 1),
(10, 1, (SELECT id FROM business_clients WHERE legacy_id=8 LIMIT 1), 'ASESORAMIENTOS IN SITU (PRECIO POR HORA)', 3.0, 75.0, 225.0, 0.0, 0.0, 225.0, 1),
(11, 1, (SELECT id FROM business_clients WHERE legacy_id=1 LIMIT 1), 'CREACIÓN CARTA', 1.0, 4500.0, 4500.0, 0.21, 945.0, 5445.0, 1),
(20, 1, (SELECT id FROM business_clients WHERE legacy_id=1 LIMIT 1), 'FORMACIÓN IN SITU (PRECIO POR HORA)', 36.0, 85.0, 3060.0, 0.21, 642.6, 3702.6, 1),
(21, 1, (SELECT id FROM business_clients WHERE legacy_id=1 LIMIT 1), 'ASESORAMIENTO ESCANDALLOS', 1.0, 1000.0, 1000.0, 0.21, 210.0, 1210.0, 1),
(22, 1, (SELECT id FROM business_clients WHERE legacy_id=3 LIMIT 1), 'ASESORAMIENTOS IN SITU (PRECIO POR HORA)', 3.0, 75.0, 225.0, 0.0, 0.0, 225.0, 1),
(29, 1, (SELECT id FROM business_clients WHERE legacy_id=10 LIMIT 1), 'ELABORACIÓN DE POSTRES (POR PERSONA)', 1.0, 45.0, 45.0, 0.0, 0.0, 45.0, 1),
(30, 1, (SELECT id FROM business_clients WHERE legacy_id=11 LIMIT 1), 'ELABORACIÓN DE POSTRES (POR PERSONA)', 1.0, 40.0, 40.0, 0.0, 0.0, 40.0, 1),
(31, 1, (SELECT id FROM business_clients WHERE legacy_id=8 LIMIT 1), 'ASESORAMIENTOS IN SITU (PRECIO POR HORA)', 3.0, 75.0, 225.0, 0.0, 0.0, 225.0, 1);

-- Entregas a cuenta
INSERT IGNORE INTO payment_advances (legacy_id, client_id, business_client_id, service_name, amount, advance_date) VALUES
(1, 1, (SELECT id FROM business_clients WHERE legacy_id=8 LIMIT 1), 'ASESORAMIENTOS IN SITU (PRECIO POR HORA)', 225.0, '2024-05-08'),
(2, 1, (SELECT id FROM business_clients WHERE legacy_id=8 LIMIT 1), 'ASESORAMIENTOS IN SITU (PRECIO POR HORA)', 225.0, '2024-05-08'),
(3, 1, (SELECT id FROM business_clients WHERE legacy_id=8 LIMIT 1), 'ASESORAMIENTOS IN SITU (PRECIO POR HORA)', 225.0, '2024-06-05');

SET FOREIGN_KEY_CHECKS=1;