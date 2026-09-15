-- ============================================================
-- CORRECCIÓN Y MEJORA DE PLANTILLAS APPCC
-- Normativa: Reglamento CE 852/2004, RD 3484/2000, RD 140/2003
-- ============================================================

-- 1. CÁMARAS REFRIGERADAS: límite correcto 0-5°C (algunos productos hasta 8°C)
UPDATE appcc_plantillas SET 
    temperatura_min = 0.0, temperatura_max = 5.0,
    descripcion = 'Control de temperatura de cámara de refrigeración. Límite crítico: 0°C a 5°C. Productos de IV gama y lácteos: máx 4°C',
    periodicidad = 'diaria'
WHERE tipo = 'camara_refrigerada' AND es_global = 1;

-- 2. CÁMARA CONGELACIÓN: límite correcto ≤ -18°C
UPDATE appcc_plantillas SET 
    temperatura_min = -30.0, temperatura_max = -18.0,
    descripcion = 'Control de temperatura de cámara de congelación. Límite crítico: ≤ -18°C. Helados: ≤ -15°C',
    periodicidad = 'diaria'
WHERE tipo = 'camara_congelacion' AND es_global = 1;

-- 3. ABATIDOR: temperatura correcta de abatimiento
UPDATE appcc_plantillas SET 
    temperatura_min = -20.0, temperatura_max = -18.0,
    descripcion = 'Control de temperatura de abatidor. Abatimiento positivo: de 65°C a 10°C en menos de 2h. Abatimiento negativo: de 65°C a -18°C en menos de 4h',
    periodicidad = 'diaria'
WHERE tipo = 'abatidor' AND es_global = 1;

-- 4. ACEITE DE FRITURA: añadir temperatura y compuestos polares
UPDATE appcc_plantillas SET 
    temperatura_min = 160.0, temperatura_max = 180.0,
    descripcion = 'Control de aceite de fritura. Temperatura máx: 180°C. Compuestos polares: máx 25% (RD 1334/1999). Cambio obligatorio si color oscuro, humo excesivo o olor rancio',
    periodicidad = 'diaria'
WHERE tipo = 'aceite' AND es_global = 1;

-- 5. BAÑO MARÍA: temperatura correcta para servicio caliente
UPDATE appcc_plantillas SET 
    temperatura_min = 65.0, temperatura_max = 90.0,
    descripcion = 'Control de temperatura de baño maría. Límite crítico: ≥ 65°C en el centro del alimento. Temperatura de mantenimiento en caliente',
    periodicidad = 'diaria'
WHERE tipo = 'bano_maria' AND es_global = 1;

-- 6. FREIDORAS: temperatura y aceite
UPDATE appcc_plantillas SET 
    temperatura_min = 160.0, temperatura_max = 180.0,
    descripcion = 'Control de temperatura de fritura y estado del aceite. Temperatura máx: 180°C. Compuestos polares: máx 25%. Renovar aceite según indicadores organolépticos',
    periodicidad = 'diaria'
WHERE tipo = 'freidora' AND es_global = 1;

-- 7. AGUA POTABLE: actualizar descripción con cloro
UPDATE appcc_plantillas SET 
    descripcion = 'Control de agua potable. Cloro residual libre: 0.2-1.0 mg/L (RD 140/2003). Temperatura: ≤ 25°C en red. pH: 6.5-9.5. Turbidez: ≤ 1 UNF',
    periodicidad = 'semanal'
WHERE tipo = 'agua' AND es_global = 1;

-- 8. FORMACIÓN PERSONAL: periodicidad correcta
UPDATE appcc_plantillas SET 
    descripcion = 'Registro de formación en higiene alimentaria. Obligatorio según Reglamento CE 852/2004 Art.4. Incluir: fecha, contenido, asistentes y firma del formador',
    periodicidad = 'anual'
WHERE tipo = 'personal' AND es_global = 1;

-- 9. CONTROL DE PLAGAS: descripción mejorada
UPDATE appcc_plantillas SET 
    descripcion = 'Control de plagas y vectores. Revisión de trampas, cebos y evidencias. Empresa autorizada obligatoria. Registro de actuaciones y productos utilizados (RD 3484/2000)',
    periodicidad = 'mensual'
WHERE tipo = 'plaga' AND es_global = 1;

-- 10. NUEVA PLANTILLA: Nivel de cloro en agua (específica)
INSERT INTO appcc_plantillas (nombre, tipo, temperatura_min, temperatura_max, periodicidad, descripcion, es_global) 
SELECT 'Control de cloro en agua', 'agua_cloro', NULL, NULL, 'diaria',
'Control diario de cloro residual libre en agua de red. Límite crítico: 0.2-1.0 mg/L (RD 140/2003). Medir en punto de uso más alejado. Acción correctora: notificar a empresa suministradora si fuera de rango. Registrar: punto de medición, valor obtenido, hora y responsable',
1
WHERE NOT EXISTS (SELECT 1 FROM appcc_plantillas WHERE tipo = 'agua_cloro' AND es_global = 1);

-- 11. NUEVA PLANTILLA: Control de temperatura en recepción de mercancías
INSERT INTO appcc_plantillas (nombre, tipo, temperatura_min, temperatura_max, periodicidad, descripcion, es_global)
SELECT 'Recepción de mercancías', 'recepcion', NULL, NULL, 'a_demanda',
'Control en recepción de materias primas. Refrigerados: ≤ 5°C. Congelados: ≤ -18°C. Verificar: etiquetado, fechas de caducidad, estado envases, temperatura y condiciones organolépticas. Rechazar lotes no conformes',
1
WHERE NOT EXISTS (SELECT 1 FROM appcc_plantillas WHERE tipo = 'recepcion' AND es_global = 1);

-- 12. NUEVA PLANTILLA: Control de temperatura en servicio
INSERT INTO appcc_plantillas (nombre, tipo, temperatura_min, temperatura_max, periodicidad, descripcion, es_global)
SELECT 'Control temperatura servicio', 'servicio', 65.0, 75.0, 'diaria',
'Control de temperatura en el momento del servicio. Platos calientes: ≥ 65°C en el centro. Platos fríos: ≤ 8°C. Medir con termómetro de sonda calibrado. Acción correctora: retirar y recalentar/enfriar según corresponda',
1
WHERE NOT EXISTS (SELECT 1 FROM appcc_plantillas WHERE tipo = 'servicio' AND es_global = 1);

SELECT COUNT(*) as total_plantillas FROM appcc_plantillas WHERE es_global = 1;
