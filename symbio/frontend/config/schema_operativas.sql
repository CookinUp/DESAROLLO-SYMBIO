-- ============================================================
-- MÓDULO OPERATIVAS DIARIAS
-- ============================================================

-- Catálogo de limpiezas (configurable por admin)
CREATE TABLE IF NOT EXISTS `operativa_limpiezas_cat` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `client_id` INT UNSIGNED NOT NULL,
  `restaurant_id` INT UNSIGNED NULL,
  `nombre` VARCHAR(150) NOT NULL,
  `zona` VARCHAR(100) NULL,
  `descripcion` TEXT NULL,
  `frecuencia` ENUM('diaria','semanal','mensual','por_turno') NOT NULL DEFAULT 'diaria',
  `turno` ENUM('manana','tarde','ambos') NOT NULL DEFAULT 'ambos',
  `sort_order` INT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_olc_client` (`client_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cabecera de operativa diaria
CREATE TABLE IF NOT EXISTS `operativas_diarias` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `client_id` INT UNSIGNED NOT NULL,
  `restaurant_id` INT UNSIGNED NOT NULL,
  `carta_id` INT UNSIGNED NULL,
  `fecha` DATE NOT NULL,
  `turno` ENUM('manana','tarde','dia_completo') NOT NULL DEFAULT 'dia_completo',
  `chef_turno_id` INT UNSIGNED NULL,
  `chef_turno_nombre` VARCHAR(150) NULL,
  `estado` ENUM('borrador','activa','cerrada') NOT NULL DEFAULT 'borrador',
  `notas_apertura` TEXT NULL,
  `notas_cierre` TEXT NULL,
  `hora_apertura` TIME NULL,
  `hora_cierre` TIME NULL,
  `created_by` VARCHAR(100) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_od_restaurant` (`restaurant_id`),
  KEY `idx_od_fecha` (`fecha`),
  CONSTRAINT `od_ibfk_client` FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tareas de la operativa
CREATE TABLE IF NOT EXISTS `operativa_tareas` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `operativa_id` INT UNSIGNED NOT NULL,
  `tipo` ENUM('mise_en_place','produccion','limpieza','appcc') NOT NULL,
  `nombre` VARCHAR(255) NOT NULL,
  `descripcion` TEXT NULL,
  `conservacion` VARCHAR(100) NULL,
  `cantidad` DECIMAL(10,3) NULL,
  `unidad` VARCHAR(30) NULL,
  `turno` ENUM('manana','tarde','ambos') NOT NULL DEFAULT 'ambos',
  `responsable_id` INT UNSIGNED NULL,
  `responsable_nombre` VARCHAR(150) NULL,
  `estado` ENUM('pendiente','en_proceso','completado') NOT NULL DEFAULT 'pendiente',
  `hora_inicio` TIME NULL,
  `hora_fin` TIME NULL,
  -- Campos específicos de producción
  `caducidad` DATE NULL,
  `envasado_vacio` TINYINT(1) NULL DEFAULT 0,
  `abatido` TINYINT(1) NULL DEFAULT 0,
  `congelado` TINYINT(1) NULL DEFAULT 0,
  -- Campos específicos de APPCC
  `temperatura_objetivo` VARCHAR(50) NULL,
  `temperatura_real` DECIMAL(5,2) NULL,
  `es_critico` TINYINT(1) NULL DEFAULT 0,
  `medida_correctora` TEXT NULL,
  -- Referencia origen
  `ficha_id` INT UNSIGNED NULL,
  `base_recipe_id` INT UNSIGNED NULL,
  `limpieza_cat_id` INT UNSIGNED NULL,
  `notas` TEXT NULL,
  `sort_order` INT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ot_operativa` (`operativa_id`),
  CONSTRAINT `ot_ibfk_operativa` FOREIGN KEY (`operativa_id`) REFERENCES `operativas_diarias`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
