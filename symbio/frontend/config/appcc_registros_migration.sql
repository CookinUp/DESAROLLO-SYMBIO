
-- ============================================================
-- MÓDULO REGISTROS APPCC - Tablas
-- ============================================================

-- 1. Tipos de equipos/elementos a controlar
CREATE TABLE IF NOT EXISTS `appcc_equipos` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `restaurant_id` INT UNSIGNED NOT NULL,
  `client_id` INT UNSIGNED NOT NULL,
  `nombre` VARCHAR(150) NOT NULL,
  `tipo` ENUM('camara_refrigerada','camara_congelacion','freidora','bano_maria','abatidor','horno','plancha','agua','superficie','utensilio','aceite','plaga','personal','trazabilidad','otro') NOT NULL DEFAULT 'otro',
  `ubicacion` VARCHAR(150) NULL,
  `descripcion` TEXT NULL,
  `temperatura_min` DECIMAL(5,1) NULL COMMENT 'Temperatura mínima permitida',
  `temperatura_max` DECIMAL(5,1) NULL COMMENT 'Temperatura máxima permitida',
  `periodicidad` ENUM('diaria','semanal','quincenal','mensual','trimestral','anual') NOT NULL DEFAULT 'diaria',
  `hora_control` TIME NULL COMMENT 'Hora habitual del control',
  `qr_code` VARCHAR(100) NULL COMMENT 'Código QR único del equipo',
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `created_by` VARCHAR(150) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_appcc_eq_restaurant` (`restaurant_id`),
  KEY `idx_appcc_eq_client` (`client_id`),
  KEY `idx_appcc_eq_qr` (`qr_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Registros de control (cada vez que se rellena un control)
CREATE TABLE IF NOT EXISTS `appcc_registros` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `equipo_id` INT UNSIGNED NOT NULL,
  `restaurant_id` INT UNSIGNED NOT NULL,
  `client_id` INT UNSIGNED NOT NULL,
  `fecha` DATE NOT NULL,
  `hora` TIME NULL,
  -- Datos del control
  `temperatura` DECIMAL(5,1) NULL,
  `valor_numerico` DECIMAL(10,2) NULL COMMENT 'Para aceites (polar%), cloro, etc.',
  `estado` ENUM('correcto','incidencia','no_aplica') NOT NULL DEFAULT 'correcto',
  `observaciones` TEXT NULL,
  `foto_url` VARCHAR(500) NULL,
  -- Acciones correctoras (si hay incidencia)
  `accion_correctora` TEXT NULL,
  `accion_fecha` DATE NULL,
  -- Firma digital
  `firmado_por_id` INT UNSIGNED NOT NULL,
  `firmado_por_nombre` VARCHAR(150) NOT NULL,
  `firmado_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Validación por admin/chef
  `validado` TINYINT(1) NOT NULL DEFAULT 0,
  `validado_por_id` INT UNSIGNED NULL,
  `validado_por_nombre` VARCHAR(150) NULL,
  `validado_at` DATETIME NULL,
  -- Cierre mensual
  `mes_cerrado` TINYINT(1) NOT NULL DEFAULT 0,
  `mes_anio` VARCHAR(7) NULL COMMENT 'YYYY-MM',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_appcc_reg_equipo` (`equipo_id`),
  KEY `idx_appcc_reg_restaurant` (`restaurant_id`),
  KEY `idx_appcc_reg_fecha` (`fecha`),
  KEY `idx_appcc_reg_mes` (`mes_anio`),
  CONSTRAINT `appcc_reg_equipo_fk` FOREIGN KEY (`equipo_id`) REFERENCES `appcc_equipos`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Cierres mensuales
CREATE TABLE IF NOT EXISTS `appcc_cierres_mes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `restaurant_id` INT UNSIGNED NOT NULL,
  `client_id` INT UNSIGNED NOT NULL,
  `mes_anio` VARCHAR(7) NOT NULL COMMENT 'YYYY-MM',
  `total_registros` INT NOT NULL DEFAULT 0,
  `registros_correctos` INT NOT NULL DEFAULT 0,
  `registros_incidencias` INT NOT NULL DEFAULT 0,
  `registros_pendientes` INT NOT NULL DEFAULT 0,
  `porcentaje_cumplimiento` DECIMAL(5,2) NOT NULL DEFAULT 0,
  `cerrado_por_id` INT UNSIGNED NOT NULL,
  `cerrado_por_nombre` VARCHAR(150) NOT NULL,
  `cerrado_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `pdf_url` VARCHAR(500) NULL,
  `notas` TEXT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_cierre_restaurant_mes` (`restaurant_id`,`mes_anio`),
  KEY `idx_cierre_client` (`client_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Plantillas de equipos por defecto (para nuevos restaurantes)
CREATE TABLE IF NOT EXISTS `appcc_plantillas` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nombre` VARCHAR(150) NOT NULL,
  `tipo` VARCHAR(50) NOT NULL,
  `temperatura_min` DECIMAL(5,1) NULL,
  `temperatura_max` DECIMAL(5,1) NULL,
  `periodicidad` VARCHAR(20) NOT NULL DEFAULT 'diaria',
  `descripcion` TEXT NULL,
  `es_global` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Insertar plantillas por defecto
INSERT IGNORE INTO `appcc_plantillas` (`nombre`,`tipo`,`temperatura_min`,`temperatura_max`,`periodicidad`,`descripcion`) VALUES
('Cámara frigorífica 1','camara_refrigerada',0.0,5.0,'diaria','Control de temperatura de cámara de refrigeración'),
('Cámara frigorífica 2','camara_refrigerada',0.0,5.0,'diaria','Control de temperatura de cámara de refrigeración'),
('Cámara de congelación','camara_congelacion',-25.0,-18.0,'diaria','Control de temperatura de cámara de congelación'),
('Freidora 1','freidora',160.0,180.0,'diaria','Control de temperatura y estado del aceite de fritura'),
('Freidora 2','freidora',160.0,180.0,'diaria','Control de temperatura y estado del aceite de fritura'),
('Baño María','bano_maria',65.0,90.0,'diaria','Control de temperatura de baño maría'),
('Abatidor de temperatura','abatidor',-20.0,-18.0,'diaria','Control de temperatura de abatidor'),
('Aceite de fritura','aceite',NULL,NULL,'semanal','Control de compuestos polares del aceite de fritura (máx 25%)'),
('Agua potable','agua',NULL,NULL,'semanal','Control de cloro residual (0.2-1 mg/L) y temperatura'),
('Limpieza cocina','superficie',NULL,NULL,'diaria','Registro de limpieza y desinfección de superficies de cocina'),
('Limpieza equipos','utensilio',NULL,NULL,'diaria','Registro de limpieza de equipos y utensilios'),
('Control de plagas','plaga',NULL,NULL,'mensual','Revisión de trampas y evidencias de plagas'),
('Formación personal','personal',NULL,NULL,'anual','Registro de formación en higiene alimentaria del personal');

-- 5. Añadir módulo a licencias (ejecutar por separado si da error de columna duplicada)
-- ALTER TABLE `licenses` ADD COLUMN `mod_appcc_registros` TINYINT(1) NOT NULL DEFAULT 0;
-- ALTER TABLE `licenses` ADD COLUMN `precio_appcc_registros` DECIMAL(8,2) NOT NULL DEFAULT 25.00;
