-- ============================================================
-- FICHAS TÉCNICAS
-- ============================================================
CREATE TABLE IF NOT EXISTS `fichas_tecnicas` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `client_id` INT UNSIGNED NOT NULL,
  `restaurant_id` INT UNSIGNED NULL,
  `partida_id` INT UNSIGNED NULL,
  `name` VARCHAR(255) NOT NULL,
  `name_en` VARCHAR(255) NULL,
  `season` VARCHAR(50) NULL,
  `year` YEAR NULL,
  `portions` INT NOT NULL DEFAULT 1,
  `composition` TEXT NULL COMMENT 'Lista ingredientes redactada',
  `elaboration` LONGTEXT NULL COMMENT 'Texto elaboración (puede tener HTML)',
  `presentation` TEXT NULL COMMENT 'Descripción presentación',
  `photo_url` VARCHAR(500) NULL,
  `vajilla` VARCHAR(255) NULL,
  `temp_service` VARCHAR(50) NULL,
  `ratio_cost_income` DECIMAL(5,2) NULL DEFAULT 0 COMMENT '% food cost objetivo',
  `non_food_cost` DECIMAL(10,4) NULL DEFAULT 0,
  `complexity_points` TINYINT NULL DEFAULT 1,
  `is_vegan` TINYINT(1) NOT NULL DEFAULT 0,
  `no_official_allergens` TINYINT(1) NOT NULL DEFAULT 0,
  `notes` TEXT NULL,
  `total_cost` DECIMAL(10,4) NULL DEFAULT 0,
  `cost_per_portion` DECIMAL(10,4) NULL DEFAULT 0,
  `pvp` DECIMAL(10,2) NULL DEFAULT 0,
  `pvp_with_vat` DECIMAL(10,2) NULL DEFAULT 0,
  `vat_rate` DECIMAL(5,2) NULL DEFAULT 10,
  `gross_margin` DECIMAL(10,2) NULL DEFAULT 0,
  `created_by` VARCHAR(100) NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ft_client` (`client_id`),
  KEY `idx_ft_restaurant` (`restaurant_id`),
  KEY `idx_ft_partida` (`partida_id`),
  KEY `idx_ft_legacy` (`legacy_id`),
  CONSTRAINT `ft_ibfk_client` FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE CASCADE,
  CONSTRAINT `ft_ibfk_restaurant` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants`(`id`) ON DELETE SET NULL,
  CONSTRAINT `ft_ibfk_partida` FOREIGN KEY (`partida_id`) REFERENCES `partidas`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Escandallo de fichas técnicas (productos directos)
CREATE TABLE IF NOT EXISTS `ficha_ingredients` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `ficha_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED NULL,
  `sub_recipe_id` INT UNSIGNED NULL COMMENT 'Receta base convertida a ingrediente',
  `quantity` DECIMAL(10,4) NOT NULL DEFAULT 0,
  `unit` VARCHAR(20) NULL,
  `unit_cost` DECIMAL(10,4) NULL DEFAULT 0,
  `line_cost` DECIMAL(10,4) NULL DEFAULT 0,
  `waste_percent` DECIMAL(5,2) NULL DEFAULT 0,
  `sort_order` INT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_fi_ficha` (`ficha_id`),
  KEY `idx_fi_product` (`product_id`),
  CONSTRAINT `fi_ibfk_ficha` FOREIGN KEY (`ficha_id`) REFERENCES `fichas_tecnicas`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fi_ibfk_product` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Subrecetas base vinculadas a fichas
CREATE TABLE IF NOT EXISTS `ficha_base_recipes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `ficha_id` INT UNSIGNED NOT NULL,
  `base_recipe_id` INT UNSIGNED NOT NULL,
  `sort_order` INT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_fbr_ficha` (`ficha_id`),
  CONSTRAINT `fbr_ibfk_ficha` FOREIGN KEY (`ficha_id`) REFERENCES `fichas_tecnicas`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Mise en place de fichas
CREATE TABLE IF NOT EXISTS `ficha_mise_en_place` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `ficha_id` INT UNSIGNED NOT NULL,
  `elaboration` VARCHAR(255) NOT NULL,
  `conservation` VARCHAR(255) NULL,
  `observations` TEXT NULL,
  `sort_order` INT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_fmep_ficha` (`ficha_id`),
  CONSTRAINT `fmep_ibfk_ficha` FOREIGN KEY (`ficha_id`) REFERENCES `fichas_tecnicas`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- APPCC de fichas técnicas
CREATE TABLE IF NOT EXISTS `ficha_appcc` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `ficha_id` INT UNSIGNED NOT NULL,
  `mise_en_place_id` INT UNSIGNED NULL,
  `elaboration_name` VARCHAR(255) NULL COMMENT 'Nombre de la elaboración (desnormalizado)',
  `step` VARCHAR(100) NULL,
  `temperature` VARCHAR(50) NULL,
  `table_color` VARCHAR(50) NULL,
  `is_critical` TINYINT(1) NOT NULL DEFAULT 0,
  `time_spec` VARCHAR(100) NULL,
  `corrective_measures` TEXT NULL,
  `sort_order` INT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_fa_ficha` (`ficha_id`),
  CONSTRAINT `fa_ibfk_ficha` FOREIGN KEY (`ficha_id`) REFERENCES `fichas_tecnicas`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
