<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$operativaId=(int)($_GET['operativa_id']??0);if(!$operativaId)Response::error('ID de operativa requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;
$op=$isSA?Database::get('SELECT * FROM operativas_diarias WHERE id=?',[$operativaId]):Database::get('SELECT * FROM operativas_diarias WHERE id=? AND client_id=?',[$operativaId,$clientId]);
if(!$op)Response::notFound('Operativa no encontrada');
if(in_array($user['role'],['chef','staff'])&&$userRestId>0&&(int)$op['restaurant_id']!==$userRestId)Response::notFound('Operativa no encontrada');

if($method==='POST'){
    Auth::blockIfReadOnly();
    $body=getBody();
    $tipo=sanitize($body['tipo']??'mise_en_place');
    $maxOrder=Database::get('SELECT MAX(sort_order) as mo FROM operativa_tareas WHERE operativa_id=?',[$operativaId]);
    $sortOrder=((int)($maxOrder['mo']??0))+1;
    Database::run("INSERT INTO operativa_tareas (operativa_id,tipo,nombre,descripcion,conservacion,cantidad,unidad,turno,responsable_id,responsable_nombre,estado,caducidad,envasado_vacio,abatido,congelado,temperatura_objetivo,es_critico,ficha_id,base_recipe_id,limpieza_cat_id,notas,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [$operativaId,$tipo,sanitize($body['nombre']??''),sanitize($body['descripcion']??''),sanitize($body['conservacion']??''),!empty($body['cantidad'])?(float)$body['cantidad']:null,sanitize($body['unidad']??''),sanitize($body['turno']??'ambos'),!empty($body['responsableId'])?(int)$body['responsableId']:null,sanitize($body['responsableNombre']??''),'pendiente',!empty($body['caducidad'])?$body['caducidad']:null,isset($body['envasadoVacio'])?(int)$body['envasadoVacio']:0,isset($body['abatido'])?(int)$body['abatido']:0,isset($body['congelado'])?(int)$body['congelado']:0,sanitize($body['temperaturaObjetivo']??''),isset($body['esCritico'])?(int)$body['esCritico']:0,!empty($body['fichaId'])?(int)$body['fichaId']:null,!empty($body['baseRecipeId'])?(int)$body['baseRecipeId']:null,!empty($body['limpiezaCatId'])?(int)$body['limpiezaCatId']:null,sanitize($body['notas']??''),$sortOrder]);
    $newId=(int)Database::lastInsertId();
    Response::success(['id'=>$newId],'Tarea creada',201);
}
if($method==='PUT'){
    Auth::blockIfReadOnly();
    $tareaId=(int)($_GET['tarea_id']??0);if(!$tareaId)Response::error('ID de tarea requerido',400);
    $tarea=Database::get('SELECT * FROM operativa_tareas WHERE id=? AND operativa_id=?',[$tareaId,$operativaId]);
    if(!$tarea)Response::notFound('Tarea no encontrada');
    $body=getBody();
    Database::run("UPDATE operativa_tareas SET nombre=?,descripcion=?,conservacion=?,cantidad=?,unidad=?,turno=?,responsable_id=?,responsable_nombre=?,estado=?,hora_inicio=?,hora_fin=?,caducidad=?,envasado_vacio=?,abatido=?,congelado=?,temperatura_objetivo=?,temperatura_real=?,es_critico=?,medida_correctora=?,notas=?,updated_at=NOW() WHERE id=?",
        [sanitize($body['nombre']??$tarea['nombre']),sanitize($body['descripcion']??$tarea['descripcion']??''),sanitize($body['conservacion']??$tarea['conservacion']??''),isset($body['cantidad'])?(float)$body['cantidad']:$tarea['cantidad'],sanitize($body['unidad']??$tarea['unidad']??''),sanitize($body['turno']??$tarea['turno']),!empty($body['responsableId'])?(int)$body['responsableId']:$tarea['responsable_id'],sanitize($body['responsableNombre']??$tarea['responsable_nombre']??''),sanitize($body['estado']??$tarea['estado']),!empty($body['horaInicio'])?$body['horaInicio']:$tarea['hora_inicio'],!empty($body['horaFin'])?$body['horaFin']:$tarea['hora_fin'],!empty($body['caducidad'])?$body['caducidad']:$tarea['caducidad'],isset($body['envasadoVacio'])?(int)$body['envasadoVacio']:(int)$tarea['envasado_vacio'],isset($body['abatido'])?(int)$body['abatido']:(int)$tarea['abatido'],isset($body['congelado'])?(int)$body['congelado']:(int)$tarea['congelado'],sanitize($body['temperaturaObjetivo']??$tarea['temperatura_objetivo']??''),isset($body['temperaturaReal'])?(float)$body['temperaturaReal']:$tarea['temperatura_real'],isset($body['esCritico'])?(int)$body['esCritico']:(int)$tarea['es_critico'],sanitize($body['medidaCorrectora']??$tarea['medida_correctora']??''),sanitize($body['notas']??$tarea['notas']??''),$tareaId]);
    Response::success([],'Tarea actualizada');
}
if($method==='DELETE'){
    Auth::blockIfReadOnly();
    $tareaId=(int)($_GET['tarea_id']??0);if(!$tareaId)Response::error('ID de tarea requerido',400);
    Database::run('DELETE FROM operativa_tareas WHERE id=? AND operativa_id=?',[$tareaId,$operativaId]);
    Response::success([],'Tarea eliminada');
}
Response::error('Metodo no permitido',405);
