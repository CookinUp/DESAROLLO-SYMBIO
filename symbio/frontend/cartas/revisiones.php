<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$carta=$isSA?Database::get('SELECT * FROM cartas WHERE id=? AND is_active=1',[$cartaId]):Database::get('SELECT * FROM cartas WHERE id=? AND client_id=? AND is_active=1',[$cartaId,$clientId]);
if(!$carta)Response::notFound('Carta no encontrada');
if($method==='GET'){
    $revId=(int)($_GET['revision_id']??0);
    if($revId){
        $rev=Database::get('SELECT * FROM carta_revisiones WHERE id=? AND carta_id=?',[$revId,$cartaId]);
        if(!$rev)Response::notFound('Revisión no encontrada');
        $platos=Database::all('SELECT * FROM carta_revision_platos WHERE revision_id=? ORDER BY uds_vendidas DESC',[$revId]);
        Response::success(['revision'=>$rev,'platos'=>$platos]);
    }
    $revs=Database::all('SELECT * FROM carta_revisiones WHERE carta_id=? ORDER BY fecha_revision DESC',[$cartaId]);
    Response::success(['revisiones'=>$revs]);
}
if($method==='POST'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $body=getBody();$fecha=sanitize($body['fechaRevision']??'');if(!$fecha)Response::error('Fecha de revisión requerida',400);
    Database::beginTransaction();
    try{
        $fechaInicio=sanitize($body['fechaInicio']??'');
        $fechaFin=sanitize($body['fechaFin']??'');
        $diasPeriodo=(int)($body['diasPeriodo']??1);
        if($diasPeriodo<1)$diasPeriodo=1;
        $cubiertosTotal=(float)($body['cubiertosperiodo']??0);
        $facturacionTotal=(float)($body['facturacionTotal']??0);
        $facturacionDiaReal=$diasPeriodo>0?round($facturacionTotal/$diasPeriodo,2):(float)($body['facturacionDiaReal']??0);
        $cubiertosdia=$diasPeriodo>0?round($cubiertosTotal/$diasPeriodo,2):$cubiertosTotal;
        Database::run('INSERT INTO carta_revisiones (carta_id,fecha_revision,fecha_inicio,fecha_fin,dias_periodo,cubiertos_periodo,cubiertos_dia_real,facturacion_dia_real,facturacion_total,notas) VALUES (?,?,?,?,?,?,?,?,?,?)',[$cartaId,$fecha,$fechaInicio?:null,$fechaFin?:null,$diasPeriodo,$cubiertosTotal,$cubiertosdia,$facturacionDiaReal,$facturacionTotal,sanitize($body['notas']??'')]);
        $revId=(int)Database::lastInsertId();
        if(!empty($body['platos'])&&is_array($body['platos'])){
            foreach($body['platos'] as $p){
                Database::run('INSERT INTO carta_revision_platos (revision_id,carta_id,ficha_id,nombre_plato,uds_vendidas,food_cost,pvp_sin_iva,margen_bruto,margen_contribucion,clasificacion,facturacion) VALUES (?,?,?,?,?,?,?,?,?,?,?)',[$revId,$cartaId,!empty($p['fichaId'])?(int)$p['fichaId']:null,sanitize($p['nombrePlato']??''),$p['udsVendidas']??0,$p['foodCost']??0,$p['pvpSinIva']??0,$p['margenBruto']??0,$p['margenContribucion']??0,sanitize($p['clasificacion']??''),sanitize($p['facturacion']??0)]);
            }
        }
        Database::commit();
        Response::success(['id'=>$revId],'Revisión creada correctamente',201);
    }catch(Throwable $e){Database::rollback();Response::error('Error: '.$e->getMessage(),500);}
}
if($method==='DELETE'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $revId=(int)($_GET['revision_id']??0);if(!$revId)Response::error('ID de revisión requerido',400);
    Database::run('DELETE FROM carta_revision_platos WHERE revision_id=?',[$revId]);
    Database::run('DELETE FROM carta_revisiones WHERE id=? AND carta_id=?',[$revId,$cartaId]);
    Response::success([],'Revisión eliminada');
}
Response::error('Metodo no permitido',405);
