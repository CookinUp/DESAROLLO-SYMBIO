
-- ============================================================
-- APPCC REDISEÑO - Tablas nuevas
-- ============================================================

-- Fases APPCC estándar (catálogo)
CREATE TABLE IF NOT EXISTS `appcc_fases_catalogo` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `codigo` VARCHAR(20) NOT NULL,
  `nombre` VARCHAR(150) NOT NULL,
  `descripcion` TEXT NULL,
  `orden` INT NOT NULL DEFAULT 0,
  `activa_por_defecto` TINYINT(1) NOT NULL DEFAULT 1,
  `condicion_activacion` VARCHAR(100) NULL COMMENT 'frescos,temperatura,abatido,envasado,etc',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Insertar fases estándar
INSERT INTO `appcc_fases_catalogo` (`codigo`,`nombre`,`descripcion`,`orden`,`activa_por_defecto`,`condicion_activacion`) VALUES
('RMP','Recepción de Materias Primas','Comprobación del correcto estado de las materias primas a su llegada',1,1,NULL),
('AMP','Almacenaje de Materias Primas','Correcto almacenaje y estiba de materias primas',2,1,NULL),
('LMP','Lavado y Selección','Desinfección y lavado de las materias primas frescas',3,0,'frescos'),
('ELA','Elaboración/Cocinado','Asegurar que se alcanzan las temperaturas de seguridad',4,1,'temperatura'),
('ENF','Enfriamiento/Abatido','Control del proceso de enfriamiento rápido',5,0,'abatido'),
('ENV','Envasado','Control del proceso de envasado',6,0,'envasado'),
('CON','Conservación y Servicio','Control de temperaturas de conservación y servicio',7,1,NULL);

-- APPCC de recetas base (rediseñado)
CREATE TABLE IF NOT EXISTS `base_recipe_appcc_v2` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `base_recipe_id` INT UNSIGNED NOT NULL,
  `fase_codigo` VARCHAR(20) NOT NULL,
  `fase_nombre` VARCHAR(150) NOT NULL,
  `descripcion_control` TEXT NULL,
  `orden` INT NOT NULL DEFAULT 0,
  -- Peligros
  `peligro_biologico` TEXT NULL,
  `peligro_quimico` TEXT NULL,
  `peligro_fisico` TEXT NULL,
  `frecuencia_medidas` VARCHAR(100) NULL,
  `responsable_medidas` VARCHAR(150) NULL,
  `medidas_preventivas` TEXT NULL,
  -- PCC
  `es_pcc` TINYINT(1) NOT NULL DEFAULT 0,
  `justificacion_pcc` TEXT NULL,
  `limite_critico` VARCHAR(255) NULL,
  `metodo_control` VARCHAR(255) NULL,
  `frecuencia_control` VARCHAR(100) NULL,
  `responsable_control` VARCHAR(150) NULL,
  `acciones_correctoras` TEXT NULL,
  `responsable_correctoras` VARCHAR(150) NULL,
  `registros_control` VARCHAR(255) NULL,
  -- Verificación
  `responsable_verificacion` VARCHAR(150) NULL,
  `metodo_verificacion` VARCHAR(255) NULL,
  `frecuencia_verificacion` VARCHAR(100) NULL,
  `registros_verificacion` VARCHAR(255) NULL,
  `procedimientos_verificacion` TEXT NULL,
  `observaciones` TEXT NULL,
  -- Meta
  `generado_automaticamente` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_appcc_v2_recipe` (`base_recipe_id`),
  CONSTRAINT `appcc_v2_recipe_fk` FOREIGN KEY (`base_recipe_id`) REFERENCES `base_recipes`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- APPCC de fichas técnicas (rediseñado)
CREATE TABLE IF NOT EXISTS `ficha_appcc_v2` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ficha_id` INT UNSIGNED NOT NULL,
  `fase_codigo` VARCHAR(20) NOT NULL,
  `fase_nombre` VARCHAR(150) NOT NULL,
  `descripcion_control` TEXT NULL,
  `orden` INT NOT NULL DEFAULT 0,
  -- Peligros
  `peligro_biologico` TEXT NULL,
  `peligro_quimico` TEXT NULL,
  `peligro_fisico` TEXT NULL,
  `frecuencia_medidas` VARCHAR(100) NULL,
  `responsable_medidas` VARCHAR(150) NULL,
  `medidas_preventivas` TEXT NULL,
  -- PCC
  `es_pcc` TINYINT(1) NOT NULL DEFAULT 0,
  `justificacion_pcc` TEXT NULL,
  `limite_critico` VARCHAR(255) NULL,
  `metodo_control` VARCHAR(255) NULL,
  `frecuencia_control` VARCHAR(100) NULL,
  `responsable_control` VARCHAR(150) NULL,
  `acciones_correctoras` TEXT NULL,
  `responsable_correctoras` VARCHAR(150) NULL,
  `registros_control` VARCHAR(255) NULL,
  -- Verificación
  `responsable_verificacion` VARCHAR(150) NULL,
  `metodo_verificacion` VARCHAR(255) NULL,
  `frecuencia_verificacion` VARCHAR(100) NULL,
  `registros_verificacion` VARCHAR(255) NULL,
  `procedimientos_verificacion` TEXT NULL,
  `observaciones` TEXT NULL,
  -- Meta
  `generado_automaticamente` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ficha_appcc_v2` (`ficha_id`),
  CONSTRAINT `ficha_appcc_v2_fk` FOREIGN KEY (`ficha_id`) REFERENCES `fichas_tecnicas`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
