<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();
$clientId=(int)($user['clientId']??0);

if($method==='GET'){
    $bcId=getParam('business_client_id','');
    $where='WHERE g.client_id=? AND g.is_active=1';$params=[$clientId];
    if($bcId){$where.=' AND g.business_client_id=?';$params[]=$bcId;}
    $gastos=Database::all("SELECT g.*,bc.name as business_client_name FROM consultoria_gastos g LEFT JOIN business_clients bc ON g.business_client_id=bc.id $where ORDER BY g.fecha DESC",$params);
    $gastos=array_map('desanitizeRow',$gastos);
    $total=Database::get("SELECT SUM(total) as total FROM consultoria_gastos WHERE client_id=? AND is_active=1".($bcId?" AND business_client_id=$bcId":''),[$clientId]);
    Response::success(['gastos'=>$gastos,'total'=>(float)($total['total']??0)]);
}
if($method==='POST'){
    $body=getBody();
    $concepto=sanitize($body['concepto']??'');if(!$concepto)Response::error('El concepto es requerido',400);
    $cant=(float)($body['cantidad']??1);$precio=(float)($body['precioUnitario']??0);
    Database::run("INSERT INTO consultoria_gastos (client_id,business_client_id,concepto,fecha,cantidad,precio_unitario,total,notas,created_by) VALUES (?,?,?,?,?,?,?,?,?)",
        [$clientId,$body['businessClientId']??null,$concepto,$body['fecha']??date('Y-m-d'),$cant,$precio,$cant*$precio,sanitize($body['notas']??''),$user['email']]);
    Response::success(['id'=>(int)Database::lastInsertId()],'Gasto registrado',201);
}
if($method==='PUT'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $body=getBody();
    $g=Database::get('SELECT * FROM consultoria_gastos WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$g)Response::notFound('Gasto no encontrado');
    $cant=(float)($body['cantidad']??$g['cantidad']);$precio=(float)($body['precioUnitario']??$g['precio_unitario']);
    Database::run("UPDATE consultoria_gastos SET business_client_id=?,concepto=?,fecha=?,cantidad=?,precio_unitario=?,total=?,notas=? WHERE id=?",
        [$body['businessClientId']??$g['business_client_id'],sanitize($body['concepto']??$g['concepto']),$body['fecha']??$g['fecha'],$cant,$precio,$cant*$precio,sanitize($body['notas']??$g['notas']??''),$id]);
    Response::success([],'Gasto actualizado');
}
if($method==='DELETE'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $g=Database::get('SELECT * FROM consultoria_gastos WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$g)Response::notFound('Gasto no encontrado');
    Database::run('UPDATE consultoria_gastos SET is_active=0 WHERE id=?',[$id]);
    Response::success([],'Gasto eliminado');
}
Response::error('Método no permitido',405);
