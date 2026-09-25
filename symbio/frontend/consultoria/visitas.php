<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();
$clientId=(int)($user['clientId']??0);

function getNextVisitaNumero($clientId){
    $year=date('Y');
    $last=Database::get("SELECT numero FROM consultoria_visitas WHERE client_id=? AND numero LIKE ? ORDER BY id DESC LIMIT 1",[$clientId,"VIS-$year-%"]);
    if($last){preg_match('/(\d+)$/',$last['numero'],$m);$n=(int)($m[1]??0)+1;}else{$n=1;}
    return "VIS-$year-".str_pad($n,3,'0',STR_PAD_LEFT);
}

if($method==='GET'){
    $id=(int)($_GET['id']??0);
    if($id){
        $v=Database::get("SELECT v.*,bc.name as business_client_name,r.name as restaurant_name FROM consultoria_visitas v LEFT JOIN business_clients bc ON v.business_client_id=bc.id LEFT JOIN restaurants r ON v.restaurant_id=r.id WHERE v.id=? AND v.client_id=? AND v.is_active=1",[$id,$clientId]);
        if(!$v)Response::notFound('Visita no encontrada');
        Response::success(['visita'=>$v]);
    }
    $bcId=getParam('business_client_id','');
    $where='WHERE v.client_id=? AND v.is_active=1';$params=[$clientId];
    if($bcId){$where.=' AND v.business_client_id=?';$params[]=$bcId;}
    $visitas=Database::all("SELECT v.*,bc.name as business_client_name,r.name as restaurant_name FROM consultoria_visitas v LEFT JOIN business_clients bc ON v.business_client_id=bc.id LEFT JOIN restaurants r ON v.restaurant_id=r.id $where ORDER BY v.fecha_visita DESC",$params);
    $visitas=array_map('desanitizeRow',$visitas);
    Response::success(['visitas'=>$visitas]);
}
if($method==='POST'){
    $body=getBody();
    $fecha=$body['fechaVisita']??date('Y-m-d');
    $numero=getNextVisitaNumero($clientId);
    Database::run("INSERT INTO consultoria_visitas (client_id,business_client_id,restaurant_id,numero,fecha_visita,hora_inicio,hora_fin,tipo_visita,personas_presentes,objetivos,observaciones,conclusiones,proximos_pasos,valoracion,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [$clientId,$body['businessClientId']??null,$body['restaurantId']??null,$numero,$fecha,$body['horaInicio']??null,$body['horaFin']??null,$body['tipoVisita']??'presencial',sanitize($body['personasPresentes']??''),sanitize($body['objetivos']??''),$body['observaciones']??'',sanitize($body['conclusiones']??''),sanitize($body['proximosPasos']??''),$body['valoracion']??null,$user['email']]);
    Response::success(['id'=>(int)Database::lastInsertId(),'numero'=>$numero],'Visita registrada',201);
}
if($method==='PUT'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $body=getBody();
    $v=Database::get('SELECT * FROM consultoria_visitas WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$v)Response::notFound('Visita no encontrada');
    Database::run("UPDATE consultoria_visitas SET business_client_id=?,restaurant_id=?,fecha_visita=?,hora_inicio=?,hora_fin=?,tipo_visita=?,personas_presentes=?,objetivos=?,observaciones=?,conclusiones=?,proximos_pasos=?,valoracion=?,updated_at=NOW() WHERE id=?",
        [$body['businessClientId']??$v['business_client_id'],$body['restaurantId']??$v['restaurant_id'],$body['fechaVisita']??$v['fecha_visita'],$body['horaInicio']??$v['hora_inicio'],$body['horaFin']??$v['hora_fin'],$body['tipoVisita']??$v['tipo_visita'],sanitize($body['personasPresentes']??$v['personas_presentes']??''),sanitize($body['objetivos']??$v['objetivos']??''),$body['observaciones']??$v['observaciones']??'',sanitize($body['conclusiones']??$v['conclusiones']??''),sanitize($body['proximosPasos']??$v['proximos_pasos']??''),$body['valoracion']??$v['valoracion'],$id]);
    Response::success([],'Visita actualizada');
}
if($method==='DELETE'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $v=Database::get('SELECT * FROM consultoria_visitas WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$v)Response::notFound('Visita no encontrada');
    Database::run('UPDATE consultoria_visitas SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
    Response::success([],'Visita eliminada');
}
Response::error('Método no permitido',405);
