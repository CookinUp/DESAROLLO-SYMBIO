<?php
/**
 * Generador automático de APPCC
 * Analiza la receta/ficha y genera las fases APPCC apropiadas
 */

function generateAPPCC(array $entity, string $type, int $entityId, int $clientId, array $user): array {
    $elaboration = mb_strtoupper($entity['elaboration'] ?? $entity['ingredients_text'] ?? '', 'UTF-8');
    $name = mb_strtoupper($entity['name'] ?? '', 'UTF-8');
    
    // Obtener chef del restaurante como responsable
    $chef = Database::get("SELECT CONCAT(u.first_name,' ',u.last_name) as nombre FROM users u WHERE u.client_id=? AND u.role IN ('chef','admin') ORDER BY u.role DESC LIMIT 1",[$clientId]);
    $responsable = $chef ? $chef['nombre'] : 'Responsable de Produccion';
    $respRecepcion = 'Responsable de Recepcion de Mercancias';
    $respAlmacen = 'Responsable de Almacen';
    
    // Obtener ingredientes para detectar tipos
    if($type==='recipe'){
        $ings=Database::all("SELECT p.name,p.family_id,pf.name as family_name FROM base_recipe_ingredients bri LEFT JOIN products p ON bri.product_id=p.id LEFT JOIN product_families pf ON p.family_id=pf.id WHERE bri.base_recipe_id=?",[$entityId]);
    }else{
        $ings=Database::all("SELECT p.name,p.family_id,pf.name as family_name FROM ficha_ingredients fi LEFT JOIN products p ON fi.product_id=p.id LEFT JOIN product_families pf ON p.family_id=pf.id WHERE fi.ficha_id=?",[$entityId]);
    }
    
    $ingNames = implode(' ', array_column($ings, 'name'));
    $ingNames = mb_strtoupper($ingNames, 'UTF-8');
    $allText = $elaboration . ' ' . $ingNames . ' ' . $name;
    
    // Detectar características
    $tieneFrescos = preg_match('/FRESC[OA]|CRUDO|VERDURA|FRUTA|CARNE|PESCADO|MARISCO|HUEVO|LACTEO|LECHE|NATA|QUESO|MANTEQUILLA/i', $allText);
    $tieneTemperatura = preg_match('/\d+\s*[°º]|HORNO|PLANCHA|FREIR|COCER|HERVIR|VAPOR|AUTOCLAVE|PASTEURIZ/i', $allText);
    $tieneAbatido = preg_match('/ABATIR|ABATIDO|ENFRI[AO]R RAPIDO|BLAST CHILLER/i', $allText);
    $tieneEnvasado = preg_match('/ENVAS|BOTE|TARRO|BOLSA|VACIO|TWIST OFF|CONSERVA/i', $allText);
    $tieneCarnicos = preg_match('/CARNE|POLLO|CERDO|TERNERA|CORDERO|PATO|CONEJO|JAMON|EMBUTIDO/i', $allText);
    $tienePescado = preg_match('/PESCADO|MARISCO|SALMON|ATUN|MERLUZA|GAMBA|LANGOSTINO|CALAMAR|PULPO|BACALAO|DORADA|LUBINA|RAPE|RODABALLO|ANCHOA|BOQUERON|SARDINA|CABALLA|BONITO/i', $allText);
    // Pescados con riesgo de anisakis
    // Riesgo ALTO: pescados azules y preparaciones crudas/marinadas
    $tieneAnisakisRiskAlto = preg_match('/SALMON|ATUN|ANCHOA|BOQUERON|SARDINA|CABALLA|BONITO|ARENQUE|BOQUER[OÓ]N|MARINADO|CEVICHE|SASHIMI|TARTAR|CARPACCIO|ESCABECHE|CRUDO|SEMICRUDO|POCO HECHO/i', $allText);
    // Riesgo MEDIO: cualquier pescado fresco que no se cocina a >65C
    $tienePescadoFresco = preg_match('/MERLUZA|RAPE|BACALAO FRESCO|DORADA|LUBINA|RODABALLO|LENGUADO|BESUGO|PARGO|CORVINA|MERO|LUBINA|PESCADO FRESCO/i', $allText);
    // Si hay pescado Y no hay temperatura de cocción suficiente (o hay preparación en frío)
    $tienePreparacionFria = preg_match('/FRIO|FRÍO|MARINADO|ESCABECHE|CRUDO|TARTAR|CEVICHE|SASHIMI|CARPACCIO|SEMICRUDO|POCO HECHO|VUELTA Y VUELTA|PLANCHA RAPIDA/i', $allText);
    // Activar anisakis si: riesgo alto, O (pescado fresco + preparación fría), O (pescado + sin temperatura alta)
    $tieneAnisakisRisk = $tieneAnisakisRiskAlto || ($tienePescadoFresco && $tienePreparacionFria) || ($tienePescado && !$tieneTemperatura);
    $tieneHuevosCrudos = preg_match('/HUEVO CRUDO|YEMA CRUDA|MAYONESA CASERA|MOUSSE|TIRAMISU|CARBONARA|ALIOLI CASERO/i', $allText);
    $tieneAlergenos = preg_match('/GLUTEN|LACTEO|FRUTO.*CASCARA|CACAHUETE|SOJA|MOSTAZA|SESAMO|SULFITO|MOLUSCO|CRUSTACEO/i', $allText);
    
    $fases = [];
    
    // FASE 1: Recepción de Materias Primas (siempre)
    $fases[] = [
        'codigo' => 'RMP',
        'nombre' => 'Recepcion de Materias Primas',
        'descripcion' => 'Comprobacion del correcto estado de las materias primas a su llegada',
        'peligro_biologico' => 'Contaminacion microbiana' . ($tieneCarnicos ? ', presencia de patogenos en carnicos' : '') . ($tienePescado ? ', histamina en pescados' : ''),
        'peligro_quimico' => 'Restos de pesticidas, aditivos no declarados',
        'peligro_fisico' => 'Cuerpos extranos, roturas de envases, etiquetas en mal estado',
        'frecuencia_medidas' => 'A demanda',
        'responsable' => $respRecepcion,
        'medidas_preventivas' => 'Usar proveedores homologados. Verificar etiquetado, fechas de caducidad y estado de envases',
        'es_pcc' => true,
        'justificacion_pcc' => 'Garantizar el correcto estado de las materias primas',
        'limite_critico' => 'Buen estado ingredientes. Temperatura correcta en productos refrigerados (<5C) y congelados (<-18C)',
        'metodo_control' => 'Visual y termometro',
        'frecuencia_control' => 'A demanda',
        'acciones_correctoras' => 'Rechazar lotes danados o fuera de temperatura',
        'registros_control' => 'Registro APPCC Recepcion Materias Primas',
        'metodo_verificacion' => 'Visual y revision de registros',
        'frecuencia_verificacion' => 'A demanda',
        'registros_verificacion' => 'Registro Verificacion APPCC',
        'procedimientos' => 'Revision de registros y visual',
    ];
    
    // FASE 2: Almacenaje (siempre)
    $fases[] = [
        'codigo' => 'AMP',
        'nombre' => 'Almacenaje de Materias Primas',
        'descripcion' => 'Correcto almacenaje y estiba de materias primas',
        'peligro_biologico' => 'Contaminaciones cruzadas y deterioro de productos frescos',
        'peligro_quimico' => '',
        'peligro_fisico' => '',
        'frecuencia_medidas' => 'Diaria',
        'responsable' => $respAlmacen,
        'medidas_preventivas' => 'Separacion por tipo de producto, temperatura adecuada, sistema FIFO',
        'es_pcc' => true,
        'justificacion_pcc' => 'Garantizar el buen estado de las materias primas durante el almacenaje',
        'limite_critico' => 'Temperatura y orden correctos. Refrigerados <5C, congelados <-18C',
        'metodo_control' => 'Visual y termometros',
        'frecuencia_control' => 'Diaria',
        'acciones_correctoras' => 'Reubicar o descartar lotes',
        'registros_control' => 'Registros de Conservacion APPCC',
        'metodo_verificacion' => 'Visual',
        'frecuencia_verificacion' => 'Diaria',
        'registros_verificacion' => 'Registros de Verificacion APPCC',
        'procedimientos' => 'Revisar que se han cumplimentado todos los registros y la ubicacion de las materias primas',
    ];
    
    // FASE 3: Lavado y Seleccion (si hay frescos)
    if($tieneFrescos){
        $fases[] = [
            'codigo' => 'LMP',
            'nombre' => 'Lavado y Seleccion de Materias Primas',
            'descripcion' => 'Desinfeccion y lavado de las materias primas frescas',
            'peligro_biologico' => 'Contaminacion microbiana superficial',
            'peligro_quimico' => 'Restos de pesticidas',
            'peligro_fisico' => 'Cuerpos extranos, tierra, insectos',
            'frecuencia_medidas' => 'A demanda',
            'responsable' => $responsable,
            'medidas_preventivas' => 'Lavado con agua potable y producto biocida autorizado, seleccion manual',
            'es_pcc' => false,
            'justificacion_pcc' => 'Garantizar que no haya contaminacion de los ingredientes',
            'limite_critico' => 'Ausencia de cuerpos extranos y suciedad visible',
            'metodo_control' => 'Inspeccion visual',
            'frecuencia_control' => 'A demanda',
            'acciones_correctoras' => 'Repetir lavado o retirar piezas en mal estado',
            'registros_control' => 'Registro de Limpieza Materias Primas',
            'metodo_verificacion' => 'Visual y registros',
            'frecuencia_verificacion' => 'Semanal',
            'registros_verificacion' => 'Registros de Verificacion APPCC',
            'procedimientos' => 'Comprobar la correcta elaboracion de registros. Revision visual del proceso',
        ];
    }
    
    // FASE 4: Elaboracion/Cocinado (si hay temperatura)
    if($tieneTemperatura){
        // Detectar temperatura específica
        preg_match('/(\d+)\s*[°º]/', $elaboration, $tempMatch);
        $tempDetectada = $tempMatch ? $tempMatch[1].'C' : '>65C';
        
        $fases[] = [
            'codigo' => 'ELA',
            'nombre' => 'Elaboracion y Cocinado',
            'descripcion' => 'Asegurar que se alcanzan las temperaturas de seguridad durante la elaboracion',
            'peligro_biologico' => 'Supervivencia microbiana por temperatura insuficiente',
            'peligro_quimico' => 'Formacion de compuestos toxicos por exceso de temperatura',
            'peligro_fisico' => 'Presencia de cuerpos extranos procedentes de utensilios',
            'frecuencia_medidas' => 'A demanda',
            'responsable' => $responsable,
            'medidas_preventivas' => 'Utensilios de cocinado desinfectados y limpios. Control de temperaturas',
            'es_pcc' => true,
            'justificacion_pcc' => 'Asegurar que se alcanzan las temperaturas de seguridad alimentaria',
            'limite_critico' => 'Temperatura interior >65C (o '.$tempDetectada.' segun receta)',
            'metodo_control' => 'Termometro de sonda',
            'frecuencia_control' => 'A demanda',
            'acciones_correctoras' => 'Prolongar cocinado hasta alcanzar temperatura correcta',
            'registros_control' => 'Registros de Coccion APPCC',
            'metodo_verificacion' => 'Registros de temperatura y maquinarias',
            'frecuencia_verificacion' => 'A demanda',
            'registros_verificacion' => 'Registros Verificacion APPCC',
            'procedimientos' => 'Supervision de procesos y registros',
        ];
    }
    
    // FASE 5: Enfriamiento/Abatido
    if($tieneAbatido){
        $fases[] = [
            'codigo' => 'ENF',
            'nombre' => 'Enfriamiento Rapido / Abatido',
            'descripcion' => 'Control del proceso de enfriamiento rapido para evitar zona de peligro',
            'peligro_biologico' => 'Crecimiento microbiano en zona de peligro (10-65C)',
            'peligro_quimico' => '',
            'peligro_fisico' => '',
            'frecuencia_medidas' => 'A demanda',
            'responsable' => $responsable,
            'medidas_preventivas' => 'Uso de abatidor de temperatura. Porciones pequenas para enfriamiento rapido',
            'es_pcc' => true,
            'justificacion_pcc' => 'Evitar el crecimiento microbiano durante el enfriamiento',
            'limite_critico' => 'De 65C a <10C en menos de 2 horas',
            'metodo_control' => 'Termometro de sonda y control de tiempos',
            'frecuencia_control' => 'A demanda',
            'acciones_correctoras' => 'Descartar producto si no se alcanza temperatura en tiempo',
            'registros_control' => 'Registros de Abatido APPCC',
            'metodo_verificacion' => 'Revision de registros de temperatura',
            'frecuencia_verificacion' => 'Semanal',
            'registros_verificacion' => 'Registros de Verificacion APPCC',
            'procedimientos' => 'Supervision de proceso y registros',
        ];
    }
    
    // FASE 6: Envasado
    if($tieneEnvasado){
        $fases[] = [
            'codigo' => 'ENV',
            'nombre' => 'Envasado',
            'descripcion' => 'Control del proceso de envasado para garantizar hermeticidad y seguridad',
            'peligro_biologico' => 'Contaminacion microbiana por envases defectuosos o mal sellados',
            'peligro_quimico' => 'Migracion de sustancias del envase al alimento',
            'peligro_fisico' => 'Fragmentos de envase, cuerpos extranos',
            'frecuencia_medidas' => 'A demanda',
            'responsable' => $responsable,
            'medidas_preventivas' => 'Envases homologados para uso alimentario. Verificacion de sellado',
            'es_pcc' => true,
            'justificacion_pcc' => 'Garantizar la hermeticidad del envase y la seguridad del producto',
            'limite_critico' => 'Sellado hermetico. Temperatura de llenado >80C (si aplica)',
            'metodo_control' => 'Visual y control de temperatura',
            'frecuencia_control' => 'A demanda',
            'acciones_correctoras' => 'Retirar envases defectuosos. Repetir proceso de sellado',
            'registros_control' => 'Registros de Envasado APPCC',
            'metodo_verificacion' => 'Visual y revision de registros',
            'frecuencia_verificacion' => 'A demanda',
            'registros_verificacion' => 'Registros de Verificacion APPCC',
            'procedimientos' => 'Inspeccion visual de envases y registros de proceso',
        ];
    }
    
    // FASE ANISAKIS: Solo si hay pescados de riesgo
    if($tieneAnisakisRisk){
        $fases[] = [
            'codigo' => 'ANI',
            'nombre' => 'Control de Anisakis',
            'descripcion' => 'Prevencion del parasito Anisakis en pescados de riesgo',
            'peligro_biologico' => 'Presencia de larvas de Anisakis en pescados azules y cefalopodos. Riesgo de anisakiosis en consumidores',
            'peligro_quimico' => '',
            'peligro_fisico' => '',
            'frecuencia_medidas' => 'A demanda',
            'responsable' => $responsable,
            'medidas_preventivas' => 'Congelacion previa a -20C durante minimo 24h (RD 1420/2006). Inspeccion visual del pescado. Uso de pescado certificado como libre de anisakis o previamente congelado',
            'es_pcc' => true,
            'justificacion_pcc' => 'Eliminacion obligatoria de larvas de Anisakis segun normativa RD 1420/2006 para pescados servidos crudos, marinados o poco cocinados',
            'limite_critico' => 'Congelacion a -20C durante minimo 24h O temperatura interior >60C durante >1 minuto',
            'metodo_control' => 'Registro de congelacion (temperatura y tiempo) o certificado del proveedor. Inspeccion visual con candling',
            'frecuencia_control' => 'A demanda (cada lote)',
            'acciones_correctoras' => 'Rechazar lote no congelado. Congelar antes de servir. No servir crudo si no hay garantia de congelacion previa',
            'registros_control' => 'Registro de Control de Anisakis. Albaranes con certificacion de congelacion',
            'metodo_verificacion' => 'Revision de registros y albaranes de proveedor',
            'frecuencia_verificacion' => 'Semanal',
            'registros_verificacion' => 'Registros de Verificacion APPCC',
            'procedimientos' => 'Verificar que todos los lotes de pescado de riesgo tienen certificacion de congelacion o registro propio',
            'observaciones' => 'Obligatorio segun RD 1420/2006. Aplica a todos los pescados servidos crudos, marinados, poco cocinados o a temperatura inferior a 60C durante menos de 1 minuto. Pescados de mayor riesgo: salmon, atun, anchoas, sardinas, caballa, bonito, merluza fresca, rape fresco y cefalopodos',
        ];
    }
    
    // FASE HUEVOS CRUDOS: Solo si hay preparaciones con huevo crudo
    if($tieneHuevosCrudos){
        $fases[] = [
            'codigo' => 'SAL',
            'nombre' => 'Control de Salmonella en Huevo Crudo',
            'descripcion' => 'Prevencion de Salmonella en elaboraciones con huevo crudo o poco cocinado',
            'peligro_biologico' => 'Salmonella spp. en huevo crudo o poco cocinado',
            'peligro_quimico' => '',
            'peligro_fisico' => '',
            'frecuencia_medidas' => 'A demanda',
            'responsable' => $responsable,
            'medidas_preventivas' => 'Usar huevo pasteurizado para elaboraciones en frio. Verificar fecha de caducidad. Conservar en refrigeracion',
            'es_pcc' => true,
            'justificacion_pcc' => 'Riesgo de Salmonella en elaboraciones con huevo crudo (mayonesa casera, mousse, tiramisu, etc.)',
            'limite_critico' => 'Uso de huevo pasteurizado O temperatura de cocinado >75C en el centro del producto',
            'metodo_control' => 'Verificacion de etiqueta (pasteurizado). Termometro de sonda',
            'frecuencia_control' => 'A demanda',
            'acciones_correctoras' => 'Sustituir por huevo pasteurizado. Desechar elaboracion si hay duda',
            'registros_control' => 'Registro de Control de Huevo',
            'metodo_verificacion' => 'Visual y revision de etiquetas',
            'frecuencia_verificacion' => 'Semanal',
            'registros_verificacion' => 'Registros de Verificacion APPCC',
            'procedimientos' => 'Verificar que se usa huevo pasteurizado en todas las elaboraciones en frio',
            'observaciones' => '',
        ];
    }

    // FASE 7: Conservacion y Servicio (siempre)
    $fases[] = [
        'codigo' => 'CON',
        'nombre' => 'Conservacion y Servicio',
        'descripcion' => 'Control de temperaturas de conservacion y condiciones de servicio',
        'peligro_biologico' => 'Crecimiento microbiano por temperatura incorrecta de conservacion',
        'peligro_quimico' => '',
        'peligro_fisico' => 'Contaminacion cruzada durante el servicio',
        'frecuencia_medidas' => 'Diaria',
        'responsable' => $responsable,
        'medidas_preventivas' => 'Mantener cadena de frio. Etiquetado con fecha de elaboracion y caducidad',
        'es_pcc' => true,
        'justificacion_pcc' => 'Garantizar la seguridad del producto durante la conservacion y el servicio',
        'limite_critico' => 'Frio: <5C. Caliente: >65C. Congelado: <-18C',
        'metodo_control' => 'Termometro',
        'frecuencia_control' => 'Diaria',
        'acciones_correctoras' => 'Descartar producto fuera de temperatura o caducado',
        'registros_control' => 'Registros de Conservacion y Servicio APPCC',
        'metodo_verificacion' => 'Visual y termometro',
        'frecuencia_verificacion' => 'Diaria',
        'registros_verificacion' => 'Registros de Verificacion APPCC',
        'procedimientos' => 'Control diario de temperaturas y revision de etiquetado',
    ];
    
    return $fases;
}
