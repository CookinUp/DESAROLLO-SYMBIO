-- ============================================================
-- MÓDULO DE CARTAS
-- ============================================================

-- Tabla principal de cartas
CREATE TABLE IF NOT EXISTS `cartas` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `client_id` INT UNSIGNED NOT NULL,
  `restaurant_id` INT UNSIGNED NULL,
  `business_client_id` INT UNSIGNED NULL,
  `name` VARCHAR(255) NOT NULL,
  `season` VARCHAR(100) NULL,
  `year` YEAR NULL,
  -- Objetivos económicos
  `objetivo_food_cost` DECIMAL(5,2) NULL DEFAULT 0 COMMENT '% objetivo food cost',
  `precio_medio_comida` DECIMAL(10,4) NULL DEFAULT 0,
  `coste_medio_comida` DECIMAL(10,4) NULL DEFAULT 0,
  `precio_medio_plato` DECIMAL(10,4) NULL DEFAULT 0,
  `objetivo_coste_staff` DECIMAL(10,4) NULL DEFAULT 0,
  `objetivo_coste_personal_dia` DECIMAL(10,2) NULL DEFAULT 0,
  `precio_medio_bebida` DECIMAL(10,4) NULL DEFAULT 0,
  `precio_pan_cubierto` DECIMAL(10,4) NULL DEFAULT 0,
  `ticket_medio_pax` DECIMAL(10,4) NULL DEFAULT 0,
  `cubiertos_previstos_dia` INT NULL DEFAULT 0,
  `coste_previsto_staff_dia` DECIMAL(10,4) NULL DEFAULT 0,
  `food_cost_previsto_dia` DECIMAL(10,4) NULL DEFAULT 0,
  `ratio_coste_fabricacion` DECIMAL(5,2) NULL DEFAULT 0,
  `coste_fabricacion_previsto` DECIMAL(10,2) NULL DEFAULT 0,
  `facturacion_comida_prevista_dia` DECIMAL(10,4) NULL DEFAULT 0,
  `coste_fabricacion_dia` DECIMAL(10,4) NULL DEFAULT 0,
  `beneficio_bruto_previsto_dia` DECIMAL(10,4) NULL DEFAULT 0,
  `nivel_complejidad` TINYINT NULL DEFAULT 1,
  `consumo_medio_comensal` DECIMAL(10,4) NULL DEFAULT 0,
  -- Notas
  `notes` TEXT NULL,
  `created_by` VARCHAR(100) NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cartas_client` (`client_id`),
  KEY `idx_cartas_restaurant` (`restaurant_id`),
  CONSTRAINT `cartas_ibfk_client` FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE CASCADE,
  CONSTRAINT `cartas_ibfk_restaurant` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Composición de la carta (fichas técnicas vinculadas)
CREATE TABLE IF NOT EXISTS `carta_fichas` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `carta_id` INT UNSIGNED NOT NULL,
  `ficha_id` INT UNSIGNED NOT NULL,
  `sort_order` INT NULL DEFAULT 0,
  `pvp_carta` DECIMAL(10,2) NULL COMMENT 'PVP específico para esta carta (puede diferir del de la ficha)',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_carta_ficha` (`carta_id`, `ficha_id`),
  KEY `idx_cf_carta` (`carta_id`),
  CONSTRAINT `cf_ibfk_carta` FOREIGN KEY (`carta_id`) REFERENCES `cartas`(`id`) ON DELETE CASCADE,
  CONSTRAINT `cf_ibfk_ficha` FOREIGN KEY (`ficha_id`) REFERENCES `fichas_tecnicas`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Revisiones de la carta (ingeniería de menú)
CREATE TABLE IF NOT EXISTS `carta_revisiones` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `carta_id` INT UNSIGNED NOT NULL,
  `fecha_revision` DATE NOT NULL,
  `fecha_inicio` DATE NULL,
  `fecha_fin` DATE NULL,
  `fecha_revision_anterior` DATE NULL,
  `dias_periodo` INT NULL DEFAULT 0,
  `cubiertos_periodo` INT NULL DEFAULT 0,
  `cubiertos_dia_real` DECIMAL(8,2) NULL DEFAULT 0,
  `facturacion_dia_real` DECIMAL(10,4) NULL DEFAULT 0,
  `facturacion_total` DECIMAL(12,2) NULL DEFAULT 0,
  `notas` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cr_carta` (`carta_id`),
  CONSTRAINT `cr_ibfk_carta` FOREIGN KEY (`carta_id`) REFERENCES `cartas`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Detalle de revisión por plato (ingeniería de menú)
CREATE TABLE IF NOT EXISTS `carta_revision_platos` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `revision_id` INT UNSIGNED NOT NULL,
  `carta_id` INT UNSIGNED NOT NULL,
  `ficha_id` INT UNSIGNED NULL,
  `nombre_plato` VARCHAR(255) NOT NULL,
  `uds_vendidas` INT NULL DEFAULT 0,
  `food_cost` DECIMAL(10,4) NULL DEFAULT 0,
  `pvp_sin_iva` DECIMAL(10,4) NULL DEFAULT 0,
  `margen_bruto` DECIMAL(10,4) NULL DEFAULT 0,
  `margen_contribucion` DECIMAL(5,4) NULL DEFAULT 0,
  `clasificacion` ENUM('ESTRELLA','VACA','PERRO','PUZZLE','') NULL DEFAULT '',
  `facturacion` DECIMAL(10,4) NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_crp_revision` (`revision_id`),
  CONSTRAINT `crp_ibfk_revision` FOREIGN KEY (`revision_id`) REFERENCES `carta_revisiones`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Posiciones de staff (catálogo)
CREATE TABLE IF NOT EXISTS `staff_posiciones` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `name` VARCHAR(100) NOT NULL,
  `sort_order` INT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Estructura de staff por revisión de carta
CREATE TABLE IF NOT EXISTS `carta_staff` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `carta_id` INT UNSIGNED NOT NULL,
  `revision_id` INT UNSIGNED NULL,
  `posicion_id` INT UNSIGNED NULL,
  `posicion_nombre` VARCHAR(100) NULL,
  `cantidad` INT NULL DEFAULT 1,
  `salario_bruto_mes` DECIMAL(10,4) NULL DEFAULT 0,
  `costes_laborales` DECIMAL(10,2) NULL DEFAULT 0,
  `horas_contrato` INT NULL DEFAULT 40,
  `turnos_partidos` INT NULL DEFAULT 0,
  `tipo_contrato` VARCHAR(50) NULL DEFAULT 'INDEFINIDO',
  `fecha_revision` DATE NULL,
  PRIMARY KEY (`id`),
  KEY `idx_cs_carta` (`carta_id`),
  CONSTRAINT `cs_ibfk_carta` FOREIGN KEY (`carta_id`) REFERENCES `cartas`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
