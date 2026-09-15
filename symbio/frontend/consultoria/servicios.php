<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();
$clientId=(int)($user['clientId']??0);
$isSA=$user['role']==='superadmin';

if($method==='GET'){
    $servicios=Database::all("SELECT * FROM consultoria_servicios WHERE (client_id IS NULL OR client_id=?) AND is_active=1 ORDER BY nombre",[$clientId]);
    Response::success(['servicios'=>$servicios]);
}
if($method==='POST'){
    $body=getBody();
    $nombre=sanitize($body['nombre']??'');
    if(!$nombre)Response::error('El nombre es requerido',400);
    Database::run("INSERT INTO consultoria_servicios (client_id,nombre,descripcion,precio_defecto,unidad) VALUES (?,?,?,?,?)",
        [$clientId,sanitize($nombre),sanitize($body['descripcion']??''),$body['precioDefecto']??0,sanitize($body['unidad']??'ud')]);
    Response::success(['id'=>(int)Database::lastInsertId()],'Servicio creado',201);
}
if($method==='PUT'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $body=getBody();
    $s=Database::get('SELECT * FROM consultoria_servicios WHERE id=? AND (client_id IS NULL OR client_id=?)',[$id,$clientId]);
    if(!$s)Response::notFound('Servicio no encontrado');
    if($s['client_id']===null&&!$isSA)Response::forbidden('No puedes editar servicios globales');
    Database::run("UPDATE consultoria_servicios SET nombre=?,descripcion=?,precio_defecto=?,unidad=?,updated_at=NOW() WHERE id=?",
        [sanitize($body['nombre']??$s['nombre']),sanitize($body['descripcion']??$s['descripcion']??''),$body['precioDefecto']??$s['precio_defecto'],sanitize($body['unidad']??$s['unidad']),$id]);
    Response::success([],'Servicio actualizado');
}
if($method==='DELETE'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $s=Database::get('SELECT * FROM consultoria_servicios WHERE id=? AND client_id=?',[$id,$clientId]);
    if(!$s)Response::notFound('Servicio no encontrado o sin permisos');
    Database::run('UPDATE consultoria_servicios SET is_active=0 WHERE id=?',[$id]);
    Response::success([],'Servicio eliminado');
}
Response::error('Método no permitido',405);
