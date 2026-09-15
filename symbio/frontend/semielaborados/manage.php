<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';

$stock=$isSA?Database::get('SELECT * FROM semielaborados_stock WHERE id=? AND is_active=1',[$id]):Database::get('SELECT * FROM semielaborados_stock WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
if(!$stock)Response::notFound('Stock no encontrado');

if($method==='GET'){
    $movimientos=Database::all('SELECT * FROM semielaborados_movimientos WHERE stock_id=? ORDER BY created_at DESC LIMIT 20',[$id]);
    Response::success(['stock'=>$stock,'movimientos'=>$movimientos]);
}
if($method==='PUT'){
    Auth::blockIfReadOnly();
    $body=getBody();
    // Ajuste de stock
    if(isset($body['ajuste'])){
        $nuevaCantidad=(float)$body['ajuste'];
        $diff=$nuevaCantidad-$stock['cantidad_disponible'];
        $cantMin=isset($body['cantidadMinima'])?(float)$body['cantidadMinima']:$stock['cantidad_minima'];
        Database::run('UPDATE semielaborados_stock SET cantidad_disponible=?,cantidad_minima=?,updated_at=NOW() WHERE id=?',[$nuevaCantidad,$cantMin,$id]);
        Database::run("INSERT INTO semielaborados_movimientos (stock_id,tipo,cantidad,cantidad_anterior,cantidad_posterior,motivo,fecha,created_by) VALUES (?,?,?,?,?,?,?,?)",
            [$id,'ajuste',abs($diff),$stock['cantidad_disponible'],$nuevaCantidad,sanitize($body['motivo']??'Ajuste manual'),date('Y-m-d'),$user['email']]);
        Response::success([],'Stock ajustado');
    }
    // Actualizar configuración
    Database::run("UPDATE semielaborados_stock SET ubicacion=?,cantidad_minima=?,fecha_caducidad=?,lote=?,notas=?,updated_at=NOW() WHERE id=?",
        [sanitize($body['ubicacion']??$stock['ubicacion']),(float)($body['cantidadMinima']??$stock['cantidad_minima']),!empty($body['fechaCaducidad'])?$body['fechaCaducidad']:$stock['fecha_caducidad'],sanitize($body['lote']??$stock['lote']??''),sanitize($body['notas']??$stock['notas']??''),$id]);
    Response::success([],'Stock actualizado');
}
if($method==='DELETE'){
    Auth::blockIfReadOnly();
    Database::run('UPDATE semielaborados_stock SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
    Response::success([],'Stock eliminado');
}
Response::error('Metodo no permitido',405);
