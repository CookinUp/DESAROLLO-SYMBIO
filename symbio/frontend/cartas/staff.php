<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$carta=$isSA?Database::get('SELECT * FROM cartas WHERE id=? AND is_active=1',[$cartaId]):Database::get('SELECT * FROM cartas WHERE id=? AND client_id=? AND is_active=1',[$cartaId,$clientId]);
if(!$carta)Response::notFound('Carta no encontrada');

if($method==='GET'){
    $posiciones=Database::all('SELECT * FROM staff_posiciones ORDER BY sort_order,id',[]);
    $estructura=Database::get('SELECT * FROM carta_staff_estructura WHERE carta_id=? ORDER BY id DESC LIMIT 1',[$cartaId]);
    $detalle=$estructura?Database::all('SELECT d.*,p.name as posicion_name FROM carta_staff_detalle d LEFT JOIN staff_posiciones p ON d.posicion_id=p.id WHERE d.estructura_id=? ORDER BY p.sort_order,d.id',[$estructura['id']]):[];
    // Última revisión para facturación real
    $lastRev=Database::get('SELECT * FROM carta_revisiones WHERE carta_id=? ORDER BY fecha_revision DESC LIMIT 1',[$cartaId]);
    Response::success(['posiciones'=>$posiciones,'estructura'=>$estructura,'detalle'=>$detalle,'lastRevision'=>$lastRev]);
}

if($method==='POST'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $body=getBody();
    Database::beginTransaction();
    try{
        // Guardar/actualizar estructura
        $e=$body['estructura']??[];
        $estructuraId=(int)($e['id']??0);
        $data=[
            'carta_id'=>$cartaId,
            'n_partidas'=>(int)($e['nPartidas']??0),
            'staff_por_turno'=>(int)($e['staffPorTurno']??0),
            'turnos_partidos'=>(int)($e['turnosPartidos']??0),
            'kitchen_porter'=>(int)($e['kitchenPorter']??0),
            'dias_apertura_semana'=>(int)($e['diasAperturaSemana']??6),
            'n_servicios_dia'=>(int)($e['nServiciosDia']??2),
            'cubiertos_previstos_dia'=>(int)($e['cubiertosPrevistosDia']??0),
            'facturacion_prevista_dia'=>(float)($e['facturacionPrevistaDia']??0),
            'facturacion_real_dia'=>(float)($e['facturacionRealDia']??0),
            'dias_vacaciones'=>(int)($e['diasVacaciones']??30),
            'dias_festivos'=>(int)($e['diasFestivos']??0),
            'dias_libres_semana'=>(float)($e['diasLibresSemana']??1),
            'absentismo'=>(float)($e['absentismo']??1),
            'vacaciones_pagadas'=>(int)($e['vacacionesPagadas']??0),
            'cierre_vacaciones'=>(int)($e['cierreVacaciones']??0),
            'dias_cierre_vacaciones'=>(int)($e['diasCierreVacaciones']??0),
            'nivel_complejidad'=>(int)($e['nivelComplejidad']??1),
            'ratio_staff_cubiertos'=>(float)($e['ratioStaffCubiertos']??35),
            'ratio_costes_laborales'=>(float)($e['ratioCostesLaborales']??0),
            'notas'=>sanitize($e['notas']??''),
        ];
        if($estructuraId){
            $sets=implode(',',array_map(fn($k)=>"$k=?",array_keys($data)));
            Database::run("UPDATE carta_staff_estructura SET $sets WHERE id=?",array_merge(array_values($data),[$estructuraId]));
        }else{
            $cols=implode(',',array_keys($data));
            $phs=implode(',',array_fill(0,count($data),'?'));
            Database::run("INSERT INTO carta_staff_estructura ($cols) VALUES ($phs)",array_values($data));
            $estructuraId=(int)Database::lastInsertId();
        }
        // Guardar detalle de posiciones
        if(isset($body['detalle'])&&is_array($body['detalle'])){
            Database::run('DELETE FROM carta_staff_detalle WHERE estructura_id=?',[$estructuraId]);
            foreach($body['detalle'] as $d){
                if(empty($d['posicionId'])&&empty($d['posicionNombre']))continue;
                Database::run('INSERT INTO carta_staff_detalle (estructura_id,carta_id,posicion_id,posicion_nombre,cantidad,salario_bruto_mes,porcentaje_costes_laborales,costes_laborales_mes,coste_total_mes,horas_contrato,n_turnos_partidos,tipo_contrato) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
                    [$estructuraId,$cartaId,
                     !empty($d['posicionId'])?(int)$d['posicionId']:null,
                     sanitize($d['posicionNombre']??''),
                     (int)($d['cantidad']??1),
                     (float)($d['salarioBrutoMes']??0),
                     (float)($d['porcentajeCostesLaborales']??30),
                     (float)($d['costesLaboralesMes']??0),
                     (float)($d['costeTotalMes']??0),
                     (float)($d['horasContrato']??40),
                     (int)($d['nTurnosPartidos']??0),
                     sanitize($d['tipoContrato']??'Indefinido'),
                    ]);
            }
        }
        Database::commit();
        Response::success(['estructuraId'=>$estructuraId],'Estructura de staff guardada',201);
    }catch(Throwable $e){Database::rollback();Response::error('Error: '.$e->getMessage(),500);}
}
Response::error('Metodo no permitido',405);
