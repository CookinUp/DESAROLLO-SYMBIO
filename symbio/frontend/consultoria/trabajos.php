<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();
$clientId=(int)($user['clientId']??0);

if($method==='GET'){
    $bcId=getParam('business_client_id','');$cobrado=getParam('cobrado','');
    $where='WHERE t.client_id=? AND t.is_active=1';$params=[$clientId];
    if($bcId){$where.=' AND t.business_client_id=?';$params[]=$bcId;}
    if($cobrado!==''){$where.=' AND t.cobrado=?';$params[]=(int)$cobrado;}
    $trabajos=Database::all("SELECT t.*,bc.name as business_client_name,r.name as restaurant_name,s.nombre as servicio_nombre FROM consultoria_trabajos t LEFT JOIN business_clients bc ON t.business_client_id=bc.id LEFT JOIN restaurants r ON t.restaurant_id=r.id LEFT JOIN consultoria_servicios s ON t.servicio_id=s.id $where ORDER BY t.fecha DESC",$params);
    $trabajos=array_map('desanitizeRow',$trabajos);
    // Totales
    $totales=Database::get("SELECT SUM(total) as total_facturado,SUM(CASE WHEN cobrado=1 THEN total ELSE 0 END) as total_cobrado,SUM(CASE WHEN cobrado=0 THEN total ELSE 0 END) as total_pendiente FROM consultoria_trabajos WHERE client_id=? AND is_active=1".($bcId?" AND business_client_id=$bcId":''),[$clientId]);
    Response::success(['trabajos'=>$trabajos,'totales'=>$totales]);
}
if($method==='POST'){
    $body=getBody();
    $desc=sanitize($body['descripcion']??'');if(!$desc)Response::error('La descripción es requerida',400);
    $cant=(float)($body['cantidad']??1);$precio=(float)($body['precioUnitario']??0);
    $sub=$cant*$precio;$ivaPct=(float)($body['ivaPorcentaje']??0);$iva=$sub*$ivaPct/100;
    Database::run("INSERT INTO consultoria_trabajos (client_id,business_client_id,restaurant_id,presupuesto_id,servicio_id,descripcion,fecha,cantidad,precio_unitario,subtotal,iva_porcentaje,iva_importe,total,cobrado,fecha_cobro,notas,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [$clientId,$body['businessClientId']??null,$body['restaurantId']??null,$body['presupuestoId']??null,$body['servicioId']??null,$desc,$body['fecha']??date('Y-m-d'),$cant,$precio,$sub,$ivaPct,$iva,$sub+$iva,$body['cobrado']??0,$body['fechaCobro']??null,sanitize($body['notas']??''),$user['email']]);
    Response::success(['id'=>(int)Database::lastInsertId()],'Trabajo registrado',201);
}
if($method==='PUT'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $body=getBody();
    $t=Database::get('SELECT * FROM consultoria_trabajos WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$t)Response::notFound('Trabajo no encontrado');
    $cant=(float)($body['cantidad']??$t['cantidad']);$precio=(float)($body['precioUnitario']??$t['precio_unitario']);
    $sub=$cant*$precio;$ivaPct=(float)($body['ivaPorcentaje']??$t['iva_porcentaje']);$iva=$sub*$ivaPct/100;
    Database::run("UPDATE consultoria_trabajos SET business_client_id=?,restaurant_id=?,servicio_id=?,descripcion=?,fecha=?,cantidad=?,precio_unitario=?,subtotal=?,iva_porcentaje=?,iva_importe=?,total=?,cobrado=?,fecha_cobro=?,notas=?,updated_at=NOW() WHERE id=?",
        [$body['businessClientId']??$t['business_client_id'],$body['restaurantId']??$t['restaurant_id'],$body['servicioId']??$t['servicio_id'],sanitize($body['descripcion']??$t['descripcion']),$body['fecha']??$t['fecha'],$cant,$precio,$sub,$ivaPct,$iva,$sub+$iva,$body['cobrado']??$t['cobrado'],$body['fechaCobro']??$t['fecha_cobro'],sanitize($body['notas']??$t['notas']??''),$id]);
    Response::success([],'Trabajo actualizado');
}
if($method==='DELETE'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $t=Database::get('SELECT * FROM consultoria_trabajos WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$t)Response::notFound('Trabajo no encontrado');
    Database::run('UPDATE consultoria_trabajos SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
    Response::success([],'Trabajo eliminado');
}
Response::error('Método no permitido',405);
