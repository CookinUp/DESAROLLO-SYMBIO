-- Añadir columnas a notifications para notificaciones de SuperAdmin
-- Ejecutar cada línea por separado si da error (por si ya existen)

ALTER TABLE notifications ADD COLUMN data JSON NULL AFTER message;
ALTER TABLE notifications ADD COLUMN `read` TINYINT(1) NOT NULL DEFAULT 0 AFTER data;
