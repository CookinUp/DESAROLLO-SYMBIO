-- ============================================================
-- SCHEMA MODULO CONSULTORIA - SYMBIO by CookinUp
-- Ejecutar en phpMyAdmin sobre la BD de produccion Y dev
-- Fecha: 22/09/2026
-- ============================================================

-- ------------------------------------------------------------
-- 1. Servicios de consultoria (catalogo global + por cliente)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consultoria_servicios (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id       INT UNSIGNED NULL COMMENT 'NULL = servicio global/plantilla',
  nombre          VARCHAR(200) NOT NULL,
  descripcion     TEXT NULL,
  precio_defecto  DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  unidad          VARCHAR(50) NOT NULL DEFAULT 'ud',
  is_active       TINYINT(1) NOT NULL DEFAULT 1,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_client (client_id),
  INDEX idx_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 2. Presupuestos
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consultoria_presupuestos (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id           INT UNSIGNED NOT NULL,
  business_client_id  INT UNSIGNED NULL,
  restaurant_id       INT UNSIGNED NULL,
  numero              VARCHAR(30) NOT NULL,
  titulo              VARCHAR(255) NOT NULL,
  descripcion_breve   VARCHAR(500) NULL,
  memoria_operaciones TEXT NULL,
  condiciones         TEXT NULL,
  resumen_ejecutivo   TEXT NULL,
  fecha               DATE NOT NULL,
  dias_trabajo        DECIMAL(6,1) NOT NULL DEFAULT 0,
  validez_hasta       DATE NULL,
  subtotal            DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  iva_porcentaje      DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  iva_importe         DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total               DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  estado              ENUM('borrador','enviado','aceptado','rechazado','cancelado','facturado') NOT NULL DEFAULT 'borrador',
  entregado           TINYINT(1) NOT NULL DEFAULT 0,
  aceptado            TINYINT(1) NOT NULL DEFAULT 0,
  notas               TEXT NULL,
  created_by          VARCHAR(150) NULL,
  is_active           TINYINT(1) NOT NULL DEFAULT 1,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NULL ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_numero (client_id, numero),
  INDEX idx_client (client_id),
  INDEX idx_bc (business_client_id),
  INDEX idx_estado (estado),
  INDEX idx_fecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 3. Detalle de lineas de presupuesto
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consultoria_presupuesto_detalle (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  presupuesto_id   INT UNSIGNED NOT NULL,
  servicio_id      INT UNSIGNED NULL,
  descripcion      VARCHAR(500) NOT NULL DEFAULT '',
  cantidad         DECIMAL(8,2) NOT NULL DEFAULT 1.00,
  precio_unitario  DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  subtotal         DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  iva_porcentaje   DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  total            DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  sort_order       INT NOT NULL DEFAULT 0,
  INDEX idx_presupuesto (presupuesto_id),
  FOREIGN KEY (presupuesto_id) REFERENCES consultoria_presupuestos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 4. Trabajos realizados
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consultoria_trabajos (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id           INT UNSIGNED NOT NULL,
  business_client_id  INT UNSIGNED NULL,
  restaurant_id       INT UNSIGNED NULL,
  presupuesto_id      INT UNSIGNED NULL,
  servicio_id         INT UNSIGNED NULL,
  descripcion         VARCHAR(500) NOT NULL,
  fecha               DATE NOT NULL,
  cantidad            DECIMAL(8,2) NOT NULL DEFAULT 1.00,
  precio_unitario     DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  subtotal            DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  iva_porcentaje      DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  iva_importe         DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total               DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  cobrado             TINYINT(1) NOT NULL DEFAULT 0,
  fecha_cobro         DATE NULL,
  notas               TEXT NULL,
  created_by          VARCHAR(150) NULL,
  is_active           TINYINT(1) NOT NULL DEFAULT 1,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_client (client_id),
  INDEX idx_bc (business_client_id),
  INDEX idx_cobrado (cobrado),
  INDEX idx_fecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 5. Albaranes
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consultoria_albaranes (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id           INT UNSIGNED NOT NULL,
  business_client_id  INT UNSIGNED NULL,
  restaurant_id       INT UNSIGNED NULL,
  factura_id          INT UNSIGNED NULL,
  numero              VARCHAR(30) NOT NULL,
  fecha               DATE NOT NULL,
  descripcion         TEXT NULL,
  subtotal            DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  iva_porcentaje      DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  iva_importe         DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total               DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  facturado           TINYINT(1) NOT NULL DEFAULT 0,
  notas               TEXT NULL,
  created_by          VARCHAR(150) NULL,
  is_active           TINYINT(1) NOT NULL DEFAULT 1,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NULL ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_numero (client_id, numero),
  INDEX idx_client (client_id),
  INDEX idx_bc (business_client_id),
  INDEX idx_facturado (facturado),
  INDEX idx_factura (factura_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 6. Lineas de albaran
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consultoria_albaran_lineas (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  albaran_id       INT UNSIGNED NOT NULL,
  trabajo_id       INT UNSIGNED NULL,
  descripcion      VARCHAR(500) NOT NULL DEFAULT '',
  cantidad         DECIMAL(8,2) NOT NULL DEFAULT 1.00,
  precio_unitario  DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  subtotal         DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  sort_order       INT NOT NULL DEFAULT 0,
  INDEX idx_albaran (albaran_id),
  FOREIGN KEY (albaran_id) REFERENCES consultoria_albaranes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 7. Facturas
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consultoria_facturas (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id           INT UNSIGNED NOT NULL,
  business_client_id  INT UNSIGNED NULL,
  restaurant_id       INT UNSIGNED NULL,
  numero              VARCHAR(30) NOT NULL,
  fecha               DATE NOT NULL,
  fecha_vencimiento   DATE NULL,
  fecha_pago          DATE NULL,
  descripcion         TEXT NULL,
  subtotal            DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  iva_porcentaje      DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  iva_importe         DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total               DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  estado              ENUM('pendiente','pagada','vencida','cancelada') NOT NULL DEFAULT 'pendiente',
  notas               TEXT NULL,
  created_by          VARCHAR(150) NULL,
  is_active           TINYINT(1) NOT NULL DEFAULT 1,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NULL ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_numero (client_id, numero),
  INDEX idx_client (client_id),
  INDEX idx_bc (business_client_id),
  INDEX idx_estado (estado),
  INDEX idx_fecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 8. Gastos por cliente
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consultoria_gastos (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id           INT UNSIGNED NOT NULL,
  business_client_id  INT UNSIGNED NULL,
  concepto            VARCHAR(300) NOT NULL,
  fecha               DATE NOT NULL,
  cantidad            DECIMAL(8,2) NOT NULL DEFAULT 1.00,
  precio_unitario     DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total               DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  notas               TEXT NULL,
  created_by          VARCHAR(150) NULL,
  is_active           TINYINT(1) NOT NULL DEFAULT 1,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_client (client_id),
  INDEX idx_bc (business_client_id),
  INDEX idx_fecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 9. Visitas de seguimiento
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consultoria_visitas (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id           INT UNSIGNED NOT NULL,
  business_client_id  INT UNSIGNED NULL,
  restaurant_id       INT UNSIGNED NULL,
  numero              VARCHAR(30) NOT NULL,
  fecha_visita        DATE NOT NULL,
  hora_inicio         TIME NULL,
  hora_fin            TIME NULL,
  tipo_visita         ENUM('presencial','telematica','mixta') NOT NULL DEFAULT 'presencial',
  personas_presentes  VARCHAR(500) NULL,
  objetivos           TEXT NULL,
  observaciones       TEXT NULL,
  conclusiones        TEXT NULL,
  proximos_pasos      TEXT NULL,
  valoracion          TINYINT UNSIGNED NULL COMMENT '1-5 estrellas',
  created_by          VARCHAR(150) NULL,
  is_active           TINYINT(1) NOT NULL DEFAULT 1,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NULL ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_numero (client_id, numero),
  INDEX idx_client (client_id),
  INDEX idx_bc (business_client_id),
  INDEX idx_fecha (fecha_visita)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- ALTER TABLES - Columna mod_consultoria en users
-- ============================================================
-- Ejecutar solo si la columna no existe todavia:
ALTER TABLE users
  ADD COLUMN mod_consultoria TINYINT(1) NOT NULL DEFAULT 0
  COMMENT '1 = acceso al modulo de consultoria'
  AFTER role;

-- ============================================================
-- DATOS INICIALES - Servicios globales de ejemplo
-- Solo se insertan si la tabla esta vacia
-- ============================================================
INSERT INTO consultoria_servicios (client_id, nombre, descripcion, precio_defecto, unidad)
SELECT * FROM (
  SELECT NULL, 'Visita de asesoria presencial', 'Visita al establecimiento para asesoramiento gastronomico', 150.00, 'visita'
  UNION ALL
  SELECT NULL, 'Consultoria online (hora)', 'Sesion de consultoria por videollamada', 80.00, 'hora'
  UNION ALL
  SELECT NULL, 'Elaboracion de carta', 'Diseno y elaboracion de carta de restaurante', 500.00, 'ud'
  UNION ALL
  SELECT NULL, 'Formacion al personal', 'Sesion de formacion para equipo de cocina o sala', 200.00, 'sesion'
  UNION ALL
  SELECT NULL, 'Auditoria APPCC', 'Revision y auditoria del sistema APPCC del establecimiento', 350.00, 'ud'
  UNION ALL
  SELECT NULL, 'Implantacion APPCC', 'Implantacion completa del sistema APPCC', 800.00, 'ud'
  UNION ALL
  SELECT NULL, 'Diseno de recetas', 'Elaboracion y estandarizacion de recetas', 120.00, 'receta'
  UNION ALL
  SELECT NULL, 'Escandallos y costes', 'Calculo de escandallos y analisis de costes', 250.00, 'ud'
) AS tmp
WHERE NOT EXISTS (SELECT 1 FROM consultoria_servicios LIMIT 1);