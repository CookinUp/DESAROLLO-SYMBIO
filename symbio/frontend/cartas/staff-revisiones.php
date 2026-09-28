<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$carta=$isSA?Database::get('SELECT * FROM cartas WHERE id=? AND is_active=1',[$cartaId]):Database::get('SELECT * FROM cartas WHERE id=? AND client_id=? AND is_active=1',[$cartaId,$clientId]);
if(!$carta)Response::notFound('Carta no encontrada');

if($method==='GET'){
    $revs=Database::all('SELECT * FROM carta_staff_revisiones WHERE carta_id=? ORDER BY mes_anio DESC',[$cartaId]);
    Response::success(['revisiones'=>$revs]);
}

if($method==='POST'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $body=getBody();
    $mesAnio=sanitize($body['mesAnio']??'');
    if(!$mesAnio||!preg_match('/^\d{4}-\d{2}$/',$mesAnio))Response::error('Mes requerido (YYYY-MM)',400);
    $revIdEdit=(int)($body['id']??0);
    $fechaInicio=sanitize($body['fechaInicio']??'');
    $fechaFin=sanitize($body['fechaFin']??'');
    // Datos del formulario de revisión (tienen prioridad sobre la estructura base)
    $revDiasAperturaSemana=(int)($body['diasAperturaSemana']??0);
    $revNServiciosDia=(int)($body['nServiciosDia']??0);
    $revCubiertosPrevistosDia=(int)($body['cubiertosPrevistosDia']??0);
    $revNivelComplejidad=(int)($body['nivelComplejidad']??0);
    $revFacturacionPrevistaDia=(float)($body['facturacionPrevistaDia']??0);

    // Calcular días reales del período si se proporcionan fechas
    $diasPeriodo=0;
    if($fechaInicio&&$fechaFin){
        $diff=round((strtotime($fechaFin)-strtotime($fechaInicio))/86400)+1;
        if($diff>0)$diasPeriodo=$diff;
    }

    

    // Obtener estructura activa
    $estructura=Database::get('SELECT * FROM carta_staff_estructura WHERE carta_id=? ORDER BY id DESC LIMIT 1',[$cartaId]);
    if(!$estructura)Response::error('Sin estructura de staff definida',404);

    $cubiertosRealesDia=(float)($body['cubiertosRealesDia']??0);
    $facturacionRealDia=(float)($body['facturacionRealDia']??0);
    $staffCocinaReal=(int)($body['staffCocinaReal']??0);
    $kpReal=(int)($body['kpReal']??0);
    $staffTotal=$staffCocinaReal+$kpReal;
    $notas=sanitize($body['notas']??'');

    // Calcular métricas
    $prodReal=$staffTotal>0?round($facturacionRealDia/$staffTotal,2):0;

    // Calcular días apertura y efectivos (igual que en staff.php)
    $semanas=52.5;
    $e=$estructura;
    $vacacionesPagadas=!empty($e['vacaciones_pagadas']);
    $vacacionesAusencia=$vacacionesPagadas?0:(int)$e['dias_vacaciones'];

    // Temporada del restaurante
    $esTemporada=false;$diasTemporada=null;
    if(!empty($carta['restaurant_id'])){
        $rest=Database::get('SELECT es_temporada,fecha_apertura_temporada,fecha_cierre_temporada FROM restaurants WHERE id=?',[$carta['restaurant_id']]);
        if($rest&&!empty($rest['es_temporada'])&&!empty($rest['fecha_apertura_temporada'])&&!empty($rest['fecha_cierre_temporada'])){
            $esTemporada=true;
            $diff=round((strtotime($rest['fecha_cierre_temporada'])-strtotime($rest['fecha_apertura_temporada']))/86400);
            if($diff>0)$diasTemporada=$diff;
        }
    }

    $diasAperturaAnio=$esTemporada&&$diasTemporada?$diasTemporada:($e['cierre_vacaciones']?((int)$e['dias_apertura_semana']*$semanas-(int)$e['dias_cierre_vacaciones']):(int)$e['dias_apertura_semana']*$semanas);
    $semanasApertura=$esTemporada&&$diasTemporada?$diasTemporada/7:(int)$e['dias_apertura_semana']*$semanas/7;
    $diasLibresAnio=$esTemporada&&$diasTemporada?(float)$e['dias_libres_semana']*$semanasApertura:(float)$e['dias_libres_semana']*$semanas;
    $totalAusencias=$vacacionesAusencia+(int)$e['dias_festivos']+$diasLibresAnio+(float)$e['absentismo'];
    $diasEfectivos=$esTemporada&&$diasTemporada?max(0,$diasTemporada-$totalAusencias):max(0,365-$totalAusencias);

    $costeTotalMes=0;
    // Si se envía detalle de posiciones editado, usarlo; si no, usar el de la estructura
    $detalleBody=$body['detalle']??null;
    if($detalleBody&&is_array($detalleBody)&&count($detalleBody)>0){
        foreach($detalleBody as $d){
            $sal=(float)($d['salarioBrutoMes']??0);
            $pct=(float)($d['porcentajeCostesLaborales']??30);
            $cant=(int)($d['cantidad']??0);
            $costeTotalMes+=($sal*(1+$pct/100))*$cant;
        }
    } else {
        $detalleDB=Database::all('SELECT * FROM carta_staff_detalle WHERE estructura_id=?',[$estructura['id']]);
        foreach($detalleDB as $d)$costeTotalMes+=(float)$d['coste_total_mes'];
    }
    // Coste/día = coste mensual / 30.44 (días promedio por mes)
    // Es el coste diario real independientemente del período
    $costeTotalDia=$costeTotalMes/30.44;
    $costeLaboralCubierto=$cubiertosRealesDia>0?round($costeTotalDia/$cubiertosRealesDia,2):0;
    $ratioCostesLab=$facturacionRealDia>0?round(($costeTotalDia/$facturacionRealDia)*100,2):0;

    // Sugerencia de staff
    $cubiertosServicioCalc=$revCubiertosPrevistosDia>0?$revCubiertosPrevistosDia:(int)$e['cubiertos_previstos_dia'];
    $facturacionPrevistaRef=$revFacturacionPrevistaDia>0?$revFacturacionPrevistaDia:(float)$e['facturacion_prevista_dia'];
    $nivelComplejidadRef=$revNivelComplejidad>0?$revNivelComplejidad:(int)($e['nivel_complejidad']??1);
    $complejidadMap=['1'=>18,'2'=>25,'3'=>30,'4'=>18,'5'=>12];
    $maxCubBase=$complejidadMap[(string)$nivelComplejidadRef]??18;
    $ajusteProd=1;
    if($facturacionRealDia>0&&$facturacionPrevistaRef>0){
        $diffFact=(($facturacionRealDia/$facturacionPrevistaRef)-1)*100;
        if($diffFact>20)$ajusteProd=1.20;
        elseif($diffFact>10)$ajusteProd=1.10;
    }
    $maxCubAjustado=$maxCubBase*$ajusteProd;
    $staffOperativoComplejidad=$maxCubAjustado>0?ceil($cubiertosServicioCalc/$maxCubAjustado):0;
    $RATIO_MAX_LABORAL=0.35;
    $costeMedioPersonaDia=$staffTotal>0&&$costeTotalDia>0?$costeTotalDia/$staffTotal:0;
    $staffMaxPorRatio=$costeMedioPersonaDia>0&&$facturacionRealDia>0?floor(($facturacionRealDia*$RATIO_MAX_LABORAL)/$costeMedioPersonaDia):0;
    $staffOperativo=$staffMaxPorRatio>0?min($staffOperativoComplejidad,$staffMaxPorRatio):$staffOperativoComplejidad;
    $factorCobertura=$diasEfectivos>0?$diasAperturaAnio/$diasEfectivos:1;
    $staffSugeridoCocina=ceil($staffOperativo*$factorCobertura);
    $staffSugeridoKP=max(1,ceil($staffSugeridoCocina*0.25));
    $staffSugeridoTotal=$staffSugeridoCocina+$staffSugeridoKP;
    // Productividad prevista = facturación prevista / staff sugerido
    $prodPrevista=$staffSugeridoTotal>0?$facturacionPrevistaRef/$staffSugeridoTotal:0;
    $diffProd=$prodPrevista>0?(($prodReal/$prodPrevista)-1)*100:0;
    // Recomendación con lógica correcta
    $staffPorEncima=$staffCocinaReal>$staffSugeridoCocina;
    $facturacionSuperior=$facturacionRealDia>$facturacionPrevistaRef;
    $recomendacion='MANTENER STAFF';
    if($prodReal>0&&$prodPrevista>0){
        if($diffProd<-10){$recomendacion='AUMENTAR STAFF';}
        elseif($diffProd>15&&$staffPorEncima&&!$facturacionSuperior){$recomendacion='REDUCIR STAFF';}
    }

    $email=trim(($user['firstName']??$user['first_name']??'').' '.($user['lastName']??$user['last_name']??''));

    // Upsert: si viene id directo, actualizar por id; si no, buscar por mes
    $existing=null;
    if($revIdEdit>0){
        $existing=Database::get('SELECT id FROM carta_staff_revisiones WHERE id=? AND carta_id=?',[$revIdEdit,$cartaId]);
    }
    if(!$existing){
        $existing=Database::get('SELECT id FROM carta_staff_revisiones WHERE carta_id=? AND mes_anio=?',[$cartaId,$mesAnio]);
    }
    $detalleJson=$detalleBody?json_encode($detalleBody):null;
    if($existing){
        Database::run('UPDATE carta_staff_revisiones SET estructura_id=?,cubiertos_reales_dia=?,facturacion_real_dia=?,staff_cocina_real=?,kp_real=?,productividad_real=?,coste_laboral_dia=?,coste_laboral_cubierto=?,ratio_costes_lab=?,staff_sugerido_cocina=?,staff_sugerido_kp=?,recomendacion=?,notas=?,fecha_inicio=?,fecha_fin=?,detalle_json=?,dias_apertura_semana=?,n_servicios_dia=?,cubiertos_previstos_dia_config=?,nivel_complejidad=?,facturacion_prevista_dia_config=?,updated_at=NOW() WHERE id=?',
            [$estructura['id'],$cubiertosRealesDia,$facturacionRealDia,$staffCocinaReal,$kpReal,$prodReal,round($costeTotalDia,2),$costeLaboralCubierto,$ratioCostesLab,$staffSugeridoCocina,$staffSugeridoKP,$recomendacion,$notas,$fechaInicio,$fechaFin,$detalleJson,$revDiasAperturaSemana,$revNServiciosDia,$revCubiertosPrevistosDia,$revNivelComplejidad,$revFacturacionPrevistaDia,$existing['id']]);
        $revId=$existing['id'];
    } else {
        Database::run('INSERT INTO carta_staff_revisiones (carta_id,estructura_id,client_id,mes_anio,cubiertos_reales_dia,facturacion_real_dia,staff_cocina_real,kp_real,productividad_real,coste_laboral_dia,coste_laboral_cubierto,ratio_costes_lab,staff_sugerido_cocina,staff_sugerido_kp,recomendacion,notas,fecha_inicio,fecha_fin,detalle_json,dias_apertura_semana,n_servicios_dia,cubiertos_previstos_dia_config,nivel_complejidad,facturacion_prevista_dia_config,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            [$cartaId,$estructura['id'],$clientId,$mesAnio,$cubiertosRealesDia,$facturacionRealDia,$staffCocinaReal,$kpReal,$prodReal,round($costeTotalDia,2),$costeLaboralCubierto,$ratioCostesLab,$staffSugeridoCocina,$staffSugeridoKP,$recomendacion,$notas,$fechaInicio,$fechaFin,$detalleJson,$revDiasAperturaSemana,$revNServiciosDia,$revCubiertosPrevistosDia,$revNivelComplejidad,$revFacturacionPrevistaDia,$email]);
        $revId=(int)Database::lastInsertId();
    }
    $rev=Database::get('SELECT * FROM carta_staff_revisiones WHERE id=?',[$revId]);
    Response::success(['revision'=>$rev],'Revisión guardada',201);
}

if($method==='DELETE'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $revId=(int)($_GET['id']??0);if(!$revId)Response::error('ID requerido',400);
    $rev=Database::get('SELECT id FROM carta_staff_revisiones WHERE id=? AND carta_id=?',[$revId,$cartaId]);
    if(!$rev)Response::notFound('Revisión no encontrada');
    Database::run('DELETE FROM carta_staff_revisiones WHERE id=?',[$revId]);
    Response::success([],'Revisión eliminada');
}
Response::error('Método no permitido',405);