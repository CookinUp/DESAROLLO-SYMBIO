-- Tabla para rastrear el progreso del onboarding de cada cliente
CREATE TABLE IF NOT EXISTS `onboarding_progress` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `client_id` INT UNSIGNED NOT NULL,
  `completed` TINYINT(1) NOT NULL DEFAULT 0,
  `step_empresa` TINYINT(1) NOT NULL DEFAULT 0,
  `step_restaurante` TINYINT(1) NOT NULL DEFAULT 0,
  `step_productos` TINYINT(1) NOT NULL DEFAULT 0,
  `step_usuario` TINYINT(1) NOT NULL DEFAULT 0,
  `skipped` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_client` (`client_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
