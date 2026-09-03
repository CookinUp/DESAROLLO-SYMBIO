-- ============================================================
-- STOCK DE SEMIELABORADOS
-- ============================================================

-- Stock de semielaborados (inventario)
CREATE TABLE IF NOT EXISTS `semielaborados_stock` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `client_id` INT UNSIGNED NOT NULL,
  `restaurant_id` INT UNSIGNED NOT NULL,
  `base_recipe_id` INT UNSIGNED NOT NULL,
  `nombre` VARCHAR(255) NOT NULL,
  `unidad` VARCHAR(30) NOT NULL DEFAULT 'kg',
  `cantidad_disponible` DECIMAL(10,3) NOT NULL DEFAULT 0,
  `cantidad_minima` DECIMAL(10,3) NULL DEFAULT 0,
  `ubicacion` ENUM('camara','congelador','almacen_seco') NOT NULL DEFAULT 'camara',
  `fecha_produccion` DATE NULL,
  `fecha_caducidad` DATE NULL,
  `lote` VARCHAR(50) NULL,
  `notas` TEXT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_by` VARCHAR(100) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ss_restaurant` (`restaurant_id`),
  KEY `idx_ss_recipe` (`base_recipe_id`),
  KEY `idx_ss_caducidad` (`fecha_caducidad`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Movimientos de stock (entradas y salidas)
CREATE TABLE IF NOT EXISTS `semielaborados_movimientos` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `stock_id` INT UNSIGNED NOT NULL,
  `operativa_id` INT UNSIGNED NULL,
  `tarea_id` INT UNSIGNED NULL,
  `tipo` ENUM('entrada','salida','ajuste','merma') NOT NULL,
  `cantidad` DECIMAL(10,3) NOT NULL,
  `cantidad_anterior` DECIMAL(10,3) NULL,
  `cantidad_posterior` DECIMAL(10,3) NULL,
  `motivo` VARCHAR(150) NULL,
  `fecha` DATE NOT NULL,
  `created_by` VARCHAR(100) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_sm_stock` (`stock_id`),
  KEY `idx_sm_operativa` (`operativa_id`),
  CONSTRAINT `sm_ibfk_stock` FOREIGN KEY (`stock_id`) REFERENCES `semielaborados_stock`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cierres de inventario (mensual/temporada/anual)
CREATE TABLE IF NOT EXISTS `semielaborados_cierres` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `client_id` INT UNSIGNED NOT NULL,
  `restaurant_id` INT UNSIGNED NOT NULL,
  `tipo` ENUM('mensual','temporada','anual') NOT NULL DEFAULT 'mensual',
  `fecha_cierre` DATE NOT NULL,
  `fecha_inicio_periodo` DATE NULL,
  `items_json` LONGTEXT NULL,
  `total_valor` DECIMAL(12,2) NULL DEFAULT 0,
  `total_entradas_periodo` DECIMAL(10,3) NULL DEFAULT 0,
  `total_salidas_periodo` DECIMAL(10,3) NULL DEFAULT 0,
  `notas` TEXT NULL,
  `created_by` VARCHAR(100) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_sc_restaurant` (`restaurant_id`),
  KEY `idx_sc_fecha` (`fecha_cierre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Suscripciones push de usuarios
CREATE TABLE IF NOT EXISTS `push_subscriptions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `client_id` INT UNSIGNED NOT NULL,
  `restaurant_id` INT UNSIGNED NULL,
  `endpoint` TEXT NOT NULL,
  `p256dh` VARCHAR(255) NOT NULL,
  `auth` VARCHAR(100) NOT NULL,
  `user_agent` VARCHAR(255) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_ps_endpoint` (endpoint(191)),
  KEY `idx_ps_user` (`user_id`),
  KEY `idx_ps_restaurant` (`restaurant_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Alertas de stock (para notificaciones in-app y push)
CREATE TABLE IF NOT EXISTS `stock_alertas` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `client_id` INT UNSIGNED NOT NULL,
  `restaurant_id` INT UNSIGNED NOT NULL,
  `stock_id` INT UNSIGNED NOT NULL,
  `tipo` ENUM('stock_bajo','caducidad_proxima') NOT NULL DEFAULT 'stock_bajo',
  `mensaje` VARCHAR(255) NOT NULL,
  `leida` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_sa_restaurant` (`restaurant_id`),
  KEY `idx_sa_leida` (`leida`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
