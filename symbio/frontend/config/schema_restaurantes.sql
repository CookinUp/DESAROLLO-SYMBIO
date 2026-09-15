-- ============================================================
-- SCHEMA: Restaurantes, Clientes, Presupuestos
-- Ejecutar en phpMyAdmin - SIN IF NOT EXISTS en ALTER TABLE
-- ============================================================

-- 1. Añadir columnas a tabla restaurants existente
-- (Si alguna da error #1060 "columna duplicada", ignórala y continúa)
ALTER TABLE `restaurants` ADD COLUMN `legacy_id` INT NULL AFTER `id`;
ALTER TABLE `restaurants` ADD COLUMN `business_client_id` INT UNSIGNED NULL AFTER `client_id`;
ALTER TABLE `restaurants` ADD COLUMN `company_name` VARCHAR(150) NULL AFTER `name`;
ALTER TABLE `restaurants` ADD COLUMN `contact_role` VARCHAR(100) NULL AFTER `contact_phone`;
ALTER TABLE `restaurants` ADD COLUMN `description` TEXT NULL AFTER `contact_role`;
ALTER TABLE `restaurants` ADD COLUMN `image_url` VARCHAR(500) NULL AFTER `logo_url`;
ALTER TABLE `restaurants` ADD COLUMN `floor_plan_sala` VARCHAR(500) NULL AFTER `image_url`;
ALTER TABLE `restaurants` ADD COLUMN `floor_plan_cocina` VARCHAR(500) NULL AFTER `floor_plan_sala`;
ALTER TABLE `restaurants` ADD COLUMN `floor_plan_otros` VARCHAR(500) NULL AFTER `floor_plan_cocina`;
ALTER TABLE `restaurants` ADD COLUMN `m2_sala` DECIMAL(8,2) NULL AFTER `floor_plan_otros`;
ALTER TABLE `restaurants` ADD COLUMN `m2_cocina` DECIMAL(8,2) NULL AFTER `m2_sala`;
ALTER TABLE `restaurants` ADD COLUMN `m2_terraza` DECIMAL(8,2) NULL AFTER `m2_cocina`;
ALTER TABLE `restaurants` ADD COLUMN `m2_otros` DECIMAL(8,2) NULL AFTER `m2_terraza`;
ALTER TABLE `restaurants` ADD COLUMN `m2_total` DECIMAL(8,2) NULL AFTER `m2_otros`;
ALTER TABLE `restaurants` ADD COLUMN `m2_per_diner` DECIMAL(6,2) NULL AFTER `m2_total`;
ALTER TABLE `restaurants` ADD COLUMN `capacity_diners` INT NULL AFTER `m2_per_diner`;
ALTER TABLE `restaurants` ADD COLUMN `m2_per_chef` DECIMAL(6,2) NULL AFTER `capacity_diners`;
ALTER TABLE `restaurants` ADD COLUMN `capacity_chefs` INT NULL AFTER `m2_per_chef`;
ALTER TABLE `restaurants` ADD COLUMN `created_by` VARCHAR(150) NULL AFTER `capacity_chefs`;

-- 2. Catálogo de tipos de espacio
CREATE TABLE IF NOT EXISTS `space_types` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `name` VARCHAR(100) NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Clientes de asesoría
CREATE TABLE IF NOT EXISTS `business_clients` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `client_id` INT UNSIGNED NULL,
  `nif` VARCHAR(20) NULL,
  `name` VARCHAR(150) NOT NULL,
  `address` VARCHAR(255) NULL,
  `postal_code` VARCHAR(10) NULL,
  `city` VARCHAR(100) NULL,
  `province` VARCHAR(100) NULL,
  `country` VARCHAR(100) NULL DEFAULT 'España',
  `phone` VARCHAR(30) NULL,
  `email` VARCHAR(150) NULL,
  `website` VARCHAR(255) NULL,
  `contact_name` VARCHAR(150) NULL,
  `contact_role` VARCHAR(100) NULL,
  `contact_phone` VARCHAR(30) NULL,
  `contact_email` VARCHAR(150) NULL,
  `payment_method` VARCHAR(100) NULL,
  `applies_vat` TINYINT(1) NOT NULL DEFAULT 0,
  `vat_rate` DECIMAL(4,2) NOT NULL DEFAULT 0.00,
  `logo_url` VARCHAR(500) NULL,
  `notes` TEXT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_by` VARCHAR(150) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_bc_client_id` (`client_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Espacios de restaurante
CREATE TABLE IF NOT EXISTS `restaurant_spaces` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `restaurant_id` INT UNSIGNED NOT NULL,
  `space_type_id` INT UNSIGNED NULL,
  `name` VARCHAR(100) NULL,
  `m2` DECIMAL(8,2) NULL DEFAULT 0,
  `assignable` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_rs_restaurant` (`restaurant_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Servicios SYMBIO
CREATE TABLE IF NOT EXISTS `services` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `client_id` INT UNSIGNED NULL,
  `name` VARCHAR(150) NOT NULL,
  `description` TEXT NULL,
  `default_price` DECIMAL(10,2) NULL,
  `default_vat_rate` DECIMAL(4,2) NOT NULL DEFAULT 0.21,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Presupuestos
CREATE TABLE IF NOT EXISTS `budgets` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `uuid` CHAR(36) NOT NULL,
  `client_id` INT UNSIGNED NOT NULL,
  `business_client_id` INT UNSIGNED NULL,
  `restaurant_id` INT UNSIGNED NULL,
  `title` VARCHAR(200) NOT NULL,
  `service_type` VARCHAR(100) NULL,
  `description` TEXT NULL,
  `applies_vat` TINYINT(1) NOT NULL DEFAULT 0,
  `vat_rate` DECIMAL(4,2) NOT NULL DEFAULT 0.21,
  `subtotal` DECIMAL(10,2) NOT NULL DEFAULT 0,
  `vat_amount` DECIMAL(10,2) NOT NULL DEFAULT 0,
  `total` DECIMAL(10,2) NOT NULL DEFAULT 0,
  `status` ENUM('draft','sent','accepted','rejected','invoiced') NOT NULL DEFAULT 'draft',
  `notes` TEXT NULL,
  `valid_until` DATE NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_budget_uuid` (`uuid`),
  KEY `idx_budget_client` (`client_id`),
  KEY `idx_budget_bc` (`business_client_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Líneas de presupuesto
CREATE TABLE IF NOT EXISTS `budget_items` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `budget_id` INT UNSIGNED NOT NULL,
  `service_id` INT UNSIGNED NULL,
  `description` VARCHAR(255) NOT NULL,
  `quantity` DECIMAL(8,2) NOT NULL DEFAULT 1,
  `unit_price` DECIMAL(10,2) NOT NULL DEFAULT 0,
  `subtotal` DECIMAL(10,2) NOT NULL DEFAULT 0,
  `sort_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_bi_budget` (`budget_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Cobros
CREATE TABLE IF NOT EXISTS `payments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `client_id` INT UNSIGNED NOT NULL,
  `business_client_id` INT UNSIGNED NULL,
  `budget_id` INT UNSIGNED NULL,
  `service_name` VARCHAR(200) NULL,
  `quantity` DECIMAL(8,2) NULL DEFAULT 1,
  `unit_price` DECIMAL(10,2) NULL DEFAULT 0,
  `subtotal` DECIMAL(10,2) NULL DEFAULT 0,
  `vat_rate` DECIMAL(4,2) NULL DEFAULT 0,
  `vat_amount` DECIMAL(10,2) NULL DEFAULT 0,
  `total` DECIMAL(10,2) NULL DEFAULT 0,
  `is_paid` TINYINT(1) NOT NULL DEFAULT 0,
  `paid_at` DATETIME NULL,
  `notes` VARCHAR(255) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pay_client` (`client_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Entregas a cuenta
CREATE TABLE IF NOT EXISTS `payment_advances` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `legacy_id` INT NULL,
  `client_id` INT UNSIGNED NOT NULL,
  `business_client_id` INT UNSIGNED NULL,
  `service_name` VARCHAR(200) NULL,
  `amount` DECIMAL(10,2) NOT NULL DEFAULT 0,
  `advance_date` DATE NULL,
  `notes` VARCHAR(255) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
