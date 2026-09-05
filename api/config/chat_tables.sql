-- ============================================================
-- SYMBIO CHAT - Tablas optimizadas
-- ============================================================

-- 1. Canales de chat
CREATE TABLE IF NOT EXISTS `chat_canales` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `restaurant_id` INT UNSIGNED NOT NULL,
  `client_id` INT UNSIGNED NOT NULL,
  `tipo` ENUM('general','cocina','operativa','avisos') NOT NULL DEFAULT 'general',
  `nombre` VARCHAR(100) NOT NULL,
  `descripcion` VARCHAR(255) NULL,
  `icono` VARCHAR(10) NULL DEFAULT '💬',
  `solo_admin_escribe` TINYINT(1) NOT NULL DEFAULT 0,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cc_restaurant` (`restaurant_id`,`activo`),
  KEY `idx_cc_client` (`client_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Mensajes (índices optimizados para polling)
CREATE TABLE IF NOT EXISTS `chat_mensajes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `canal_id` INT UNSIGNED NOT NULL,
  `restaurant_id` INT UNSIGNED NOT NULL,
  `client_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `user_nombre` VARCHAR(150) NOT NULL,
  `user_avatar` VARCHAR(500) NULL,
  `contenido` TEXT NOT NULL,
  `tipo` ENUM('texto','imagen','sistema') NOT NULL DEFAULT 'texto',
  `imagen_url` VARCHAR(500) NULL,
  `ref_tipo` ENUM('ficha','receta_base','operativa','appcc','tarea') NULL,
  `ref_id` INT UNSIGNED NULL,
  `ref_nombre` VARCHAR(255) NULL,
  `menciones` JSON NULL,
  `editado` TINYINT(1) NOT NULL DEFAULT 0,
  `eliminado` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cm_canal_id` (`canal_id`,`eliminado`,`id`),  -- clave para polling
  KEY `idx_cm_restaurant` (`restaurant_id`,`eliminado`),
  KEY `idx_cm_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Lecturas (para badges de no leídos)
CREATE TABLE IF NOT EXISTS `chat_lecturas` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `canal_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `ultimo_mensaje_id` INT UNSIGNED NOT NULL DEFAULT 0,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_cl_canal_user` (`canal_id`,`user_id`),
  KEY `idx_cl_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Indicador "escribiendo..." (tabla pequeña, se limpia sola)
CREATE TABLE IF NOT EXISTS `chat_typing` (
  `canal_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `user_nombre` VARCHAR(150) NOT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`canal_id`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Limpieza automática de typing (evento programado)
-- Si tienes eventos MySQL activados, descomenta esto:
-- CREATE EVENT IF NOT EXISTS `clean_chat_typing`
-- ON SCHEDULE EVERY 30 SECOND
-- DO DELETE FROM chat_typing WHERE updated_at < DATE_SUB(NOW(), INTERVAL 10 SECOND);

