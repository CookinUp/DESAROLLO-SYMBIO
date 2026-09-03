-- Ejecutar estas líneas UNA A UNA en phpMyAdmin:

ALTER TABLE `licenses` ADD COLUMN `mod_appcc_registros` TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `licenses` ADD COLUMN `precio_appcc_registros` DECIMAL(8,2) NOT NULL DEFAULT 25.00;
