-- Menús de eventos
CREATE TABLE IF NOT EXISTS `menus_eventos` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `client_id` INT UNSIGNED NOT NULL,
  `restaurant_id` INT UNSIGNED NULL,
  `business_client_id` INT UNSIGNED NULL,
  `created_by` VARCHAR(100) NULL,
  `nombre_evento` VARCHAR(255) NOT NULL,
  `fecha_evento` DATE NULL,
  `n_personas` INT NULL DEFAULT 1,
  `lugar_evento` VARCHAR(255) NULL,
  `es_catering` TINYINT(1) NULL DEFAULT 0,
  `coste_ingreso_comida` DECIMAL(5,2) NULL DEFAULT 21,
  `coste_ingreso_bebida` DECIMAL(5,2) NULL DEFAULT 50,
  `asignacion_bebidas` DECIMAL(10,2) NULL DEFAULT 0,
  `iva_alimentacion` DECIMAL(5,2) NULL DEFAULT 10,
  `iva_bebidas` DECIMAL(5,2) NULL DEFAULT 21,
  `descuento` DECIMAL(5,2) NULL DEFAULT 0,
  `datos_adicionales` TEXT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_me_client` (`client_id`),
  KEY `idx_me_fecha` (`fecha_evento`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Composición del menú (fichas técnicas)
CREATE TABLE IF NOT EXISTS `menu_composicion` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `menu_id` INT UNSIGNED NOT NULL,
  `ficha_id` INT UNSIGNED NOT NULL,
  `n_pax` INT NULL DEFAULT 1,
  `coste` DECIMAL(10,4) NULL DEFAULT 0,
  `coste_pax` DECIMAL(10,4) NULL DEFAULT 0,
  `sort_order` INT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_mc_menu` (`menu_id`),
  CONSTRAINT `mc_ibfk_menu` FOREIGN KEY (`menu_id`) REFERENCES `menus_eventos`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copa de bienvenida
CREATE TABLE IF NOT EXISTS `menu_copa_bienvenida` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `menu_id` INT UNSIGNED NOT NULL,
  `bebida` VARCHAR(255) NULL,
  `coste_bebida` DECIMAL(10,4) NULL DEFAULT 0,
  `aperitivo_ficha_id` INT UNSIGNED NULL,
  `aperitivo_nombre` VARCHAR(255) NULL,
  `coste_aperitivo` DECIMAL(10,4) NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_mcb_menu` (`menu_id`),
  CONSTRAINT `mcb_ibfk_menu` FOREIGN KEY (`menu_id`) REFERENCES `menus_eventos`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
