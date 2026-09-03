<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);

if($method==='GET'){
    $limpiezas=Database::all('SELECT * FROM operativa_limpiezas_cat WHERE client_id=? AND is_active=1 ORDER BY sort_order,nombre',[$clientId]);
    Response::success(['limpiezas'=>$limpiezas]);
}
if($method==='POST'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $body=getBody();$nombre=sanitize($body['nombre']??'');if(!$nombre)Response::error('Nombre requerido',400);
    $maxOrder=(int)(Database::get('SELECT MAX(sort_order) as mo FROM operativa_limpiezas_cat WHERE client_id=?',[$clientId])['mo']??0);
    Database::run("INSERT INTO operativa_limpiezas_cat (client_id,restaurant_id,nombre,zona,descripcion,frecuencia,turno,sort_order) VALUES (?,?,?,?,?,?,?,?)",
        [$clientId,!empty($body['restaurantId'])?(int)$body['restaurantId']:null,$nombre,sanitize($body['zona']??''),sanitize($body['descripcion']??''),sanitize($body['frecuencia']??'diaria'),sanitize($body['turno']??'ambos'),$maxOrder+1]);
    Response::success(['id'=>(int)Database::lastInsertId()],'Limpieza creada',201);
}
if($method==='PUT'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $body=getBody();
    Database::run("UPDATE operativa_limpiezas_cat SET nombre=?,zona=?,descripcion=?,frecuencia=?,turno=? WHERE id=? AND client_id=?",
        [sanitize($body['nombre']??''),sanitize($body['zona']??''),sanitize($body['descripcion']??''),sanitize($body['frecuencia']??'diaria'),sanitize($body['turno']??'ambos'),$id,$clientId]);
    Response::success([],'Limpieza actualizada');
}
if($method==='DELETE'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    Database::run('UPDATE operativa_limpiezas_cat SET is_active=0 WHERE id=? AND client_id=?',[$id,$clientId]);
    Response::success([],'Limpieza eliminada');
}
Response::error('Metodo no permitido',405);
