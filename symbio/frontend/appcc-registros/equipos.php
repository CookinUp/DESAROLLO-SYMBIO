<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);
$restaurantId=(int)($_GET['restaurant_id']??0);
$isAdmin=in_array($user['role'],['admin','superadmin']);
$isChef=$user['role']==='chef';
$isStaff=$user['role']==='staff';
$userRestaurantId=(int)($user['restaurantId']??0);

if($method==='GET'){
    $id=(int)($_GET['id']??0);
    if($id){
        $eq=Database::get("SELECT * FROM appcc_equipos WHERE id=? AND client_id=? AND activo=1",[$id,$clientId]);
        if(!$eq)Response::notFound('Equipo no encontrado');
        Response::success(['equipo'=>$eq]);
    }
    $where='WHERE ae.client_id=? AND ae.activo=1';$params=[$clientId];
    if($restaurantId){$where.=' AND ae.restaurant_id=?';$params[]=$restaurantId;}
    elseif($isChef&&$userRestaurantId){$where.=' AND ae.restaurant_id=?';$params[]=$userRestaurantId;}
    elseif($isStaff&&$userRestaurantId){$where.=' AND ae.restaurant_id=?';$params[]=$userRestaurantId;}
    $equipos=Database::all("SELECT ae.*,r.name as restaurant_name FROM appcc_equipos ae LEFT JOIN restaurants r ON ae.restaurant_id=r.id $where ORDER BY ae.tipo,ae.nombre",$params);
    Response::success(['equipos'=>$equipos]);
}

if($method==='POST'){
    if(!$isAdmin&&!$isChef)Response::forbidden('Solo admin o chef pueden crear equipos');
    $body=getBody();
    $nombre=sanitize($body['nombre']??'');if(!$nombre)Response::error('Nombre requerido',400);
    $restId=(int)($body['restaurantId']??$user['restaurantId']??0);
    if(!$restId)Response::error('Restaurante requerido',400);
    // Generar QR único
    $qr='EQ-'.strtoupper(substr(md5(uniqid()),0,8));
    Database::run("INSERT INTO appcc_equipos (restaurant_id,client_id,nombre,tipo,ubicacion,descripcion,temperatura_min,temperatura_max,periodicidad,hora_control,qr_code,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
        [$restId,$clientId,$nombre,sanitize($body['tipo']??'otro'),sanitize($body['ubicacion']??''),sanitize($body['descripcion']??''),$body['temperaturaMin']??null,$body['temperaturaMax']??null,$body['periodicidad']??'diaria',$body['horaControl']??null,$qr,$user['email']]);
    $newId=(int)Database::lastInsertId();
    Response::success(['id'=>$newId,'qr_code'=>$qr],'Equipo creado',201);
}

if($method==='PUT'){
    if(!$isAdmin&&!$isChef)Response::forbidden('Solo admin o chef pueden editar equipos');
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $eq=Database::get('SELECT * FROM appcc_equipos WHERE id=? AND client_id=? AND activo=1',[$id,$clientId]);
    if(!$eq)Response::notFound('Equipo no encontrado');
    $body=getBody();
    Database::run("UPDATE appcc_equipos SET nombre=?,tipo=?,ubicacion=?,descripcion=?,temperatura_min=?,temperatura_max=?,periodicidad=?,hora_control=?,updated_at=NOW() WHERE id=?",
        [sanitize($body['nombre']??$eq['nombre']),sanitize($body['tipo']??$eq['tipo']),sanitize($body['ubicacion']??$eq['ubicacion']??''),sanitize($body['descripcion']??$eq['descripcion']??''),$body['temperaturaMin']??$eq['temperatura_min'],$body['temperaturaMax']??$eq['temperatura_max'],$body['periodicidad']??$eq['periodicidad'],$body['horaControl']??$eq['hora_control'],$id]);
    Response::success([],'Equipo actualizado');
}

if($method==='DELETE'){
    if(!$isAdmin)Response::forbidden('Solo admin puede eliminar equipos');
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    Database::run('UPDATE appcc_equipos SET activo=0,updated_at=NOW() WHERE id=? AND client_id=?',[$id,$clientId]);
    Response::success([],'Equipo eliminado');
}
Response::error('Metodo no permitido',405);
