<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();
$clientId=(int)($user['clientId']??0);
$isSA=$user['role']==='superadmin';

function getNextNumero($clientId,$prefix='PRES'){
    $year=date('Y');
    $last=Database::get("SELECT numero FROM consultoria_presupuestos WHERE client_id=? AND numero LIKE ? ORDER BY id DESC LIMIT 1",[$clientId,"$prefix-$year-%"]);
    if($last){preg_match('/(\d+)$/',$last['numero'],$m);$n=(int)($m[1]??0)+1;}else{$n=1;}
    return "$prefix-$year-".str_pad($n,3,'0',STR_PAD_LEFT);
}

if($method==='GET'){
    $id=(int)($_GET['id']??0);
    if($id){
        $p=Database::get("SELECT p.*,bc.name as business_client_name,r.name as restaurant_name FROM consultoria_presupuestos p LEFT JOIN business_clients bc ON p.business_client_id=bc.id LEFT JOIN restaurants r ON p.restaurant_id=r.id WHERE p.id=? AND p.client_id=? AND p.is_active=1",[$id,$clientId]);
        if(!$p)Response::notFound('Presupuesto no encontrado');
        $detalle=Database::all("SELECT d.*,s.nombre as servicio_nombre FROM consultoria_presupuesto_detalle d LEFT JOIN consultoria_servicios s ON d.servicio_id=s.id WHERE d.presupuesto_id=? ORDER BY d.sort_order",[$id]);
        Response::success(['presupuesto'=>$p,'detalle'=>$detalle]);
    }
    $bcId=getParam('business_client_id','');$estado=getParam('estado','');
    $where='WHERE p.client_id=? AND p.is_active=1';$params=[$clientId];
    if($bcId){$where.=' AND p.business_client_id=?';$params[]=$bcId;}
    if($estado){$where.=' AND p.estado=?';$params[]=$estado;}
    $presupuestos=Database::all("SELECT p.*,bc.name as business_client_name,r.name as restaurant_name FROM consultoria_presupuestos p LEFT JOIN business_clients bc ON p.business_client_id=bc.id LEFT JOIN restaurants r ON p.restaurant_id=r.id $where ORDER BY p.created_at DESC",$params);
    Response::success(['presupuestos'=>$presupuestos]);
}
if($method==='POST'){
    $body=getBody();
    $titulo=sanitize($body['titulo']??'');if(!$titulo)Response::error('El título es requerido',400);
    $numero=getNextNumero($clientId);
    Database::run("INSERT INTO consultoria_presupuestos (client_id,business_client_id,restaurant_id,numero,titulo,descripcion_breve,memoria_operaciones,condiciones,resumen_ejecutivo,fecha,dias_trabajo,validez_hasta,subtotal,iva_porcentaje,iva_importe,total,estado,entregado,aceptado,notas,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [$clientId,$body['businessClientId']??null,$body['restaurantId']??null,$numero,$titulo,sanitize($body['descripcionBreve']??''),$body['memoriaOperaciones']??'',$body['condiciones']??'',$body['resumenEjecutivo']??'',
        $body['fecha']??date('Y-m-d'),$body['diasTrabajo']??0,$body['validezHasta']??null,
        $body['subtotal']??0,$body['ivaPorcentaje']??0,$body['ivaImporte']??0,$body['total']??0,
        $body['estado']??'borrador',$body['entregado']??0,$body['aceptado']??0,sanitize($body['notas']??''),$user['email']]);
    $newId=(int)Database::lastInsertId();
    // Guardar detalle
    if(!empty($body['detalle'])&&is_array($body['detalle'])){
        foreach($body['detalle'] as $i=>$d){
            $sub=(float)($d['cantidad']??1)*(float)($d['precioUnitario']??0);
            $iva=$sub*(float)($d['ivaPorcentaje']??0)/100;
            Database::run("INSERT INTO consultoria_presupuesto_detalle (presupuesto_id,servicio_id,descripcion,cantidad,precio_unitario,subtotal,iva_porcentaje,total,sort_order) VALUES (?,?,?,?,?,?,?,?,?)",
                [$newId,$d['servicioId']??null,sanitize($d['descripcion']??''),$d['cantidad']??1,$d['precioUnitario']??0,$sub,$d['ivaPorcentaje']??0,$sub+$iva,$i+1]);
        }
    }
    logActivity($user['id'],$clientId,'create_presupuesto','consultoria_presupuesto',$newId);
    Response::success(['id'=>$newId,'numero'=>$numero],'Presupuesto creado',201);
}
if($method==='PUT'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $body=getBody();
    $p=Database::get('SELECT * FROM consultoria_presupuestos WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$p)Response::notFound('Presupuesto no encontrado');
    Database::run("UPDATE consultoria_presupuestos SET business_client_id=?,restaurant_id=?,titulo=?,descripcion_breve=?,memoria_operaciones=?,condiciones=?,resumen_ejecutivo=?,fecha=?,dias_trabajo=?,validez_hasta=?,subtotal=?,iva_porcentaje=?,iva_importe=?,total=?,estado=?,entregado=?,aceptado=?,notas=?,updated_at=NOW() WHERE id=?",
        [$body['businessClientId']??$p['business_client_id'],$body['restaurantId']??$p['restaurant_id'],sanitize($body['titulo']??$p['titulo']),sanitize($body['descripcionBreve']??$p['descripcion_breve']??''),$body['memoriaOperaciones']??$p['memoria_operaciones']??'',$body['condiciones']??$p['condiciones']??'',$body['resumenEjecutivo']??$p['resumen_ejecutivo']??'',$body['fecha']??$p['fecha'],$body['diasTrabajo']??$p['dias_trabajo'],$body['validezHasta']??$p['validez_hasta'],$body['subtotal']??$p['subtotal'],$body['ivaPorcentaje']??$p['iva_porcentaje'],$body['ivaImporte']??$p['iva_importe'],$body['total']??$p['total'],$body['estado']??$p['estado'],$body['entregado']??$p['entregado'],$body['aceptado']??$p['aceptado'],sanitize($body['notas']??$p['notas']??''),$id]);
    if(isset($body['detalle'])&&is_array($body['detalle'])){
        Database::run('DELETE FROM consultoria_presupuesto_detalle WHERE presupuesto_id=?',[$id]);
        foreach($body['detalle'] as $i=>$d){
            $sub=(float)($d['cantidad']??1)*(float)($d['precioUnitario']??0);
            $iva=$sub*(float)($d['ivaPorcentaje']??0)/100;
            Database::run("INSERT INTO consultoria_presupuesto_detalle (presupuesto_id,servicio_id,descripcion,cantidad,precio_unitario,subtotal,iva_porcentaje,total,sort_order) VALUES (?,?,?,?,?,?,?,?,?)",
                [$id,$d['servicioId']??null,sanitize($d['descripcion']??''),$d['cantidad']??1,$d['precioUnitario']??0,$sub,$d['ivaPorcentaje']??0,$sub+$iva,$i+1]);
        }
    }
    Response::success([],'Presupuesto actualizado');
}
if($method==='DELETE'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $p=Database::get('SELECT * FROM consultoria_presupuestos WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$p)Response::notFound('Presupuesto no encontrado');
    Database::run('UPDATE consultoria_presupuestos SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
    Response::success([],'Presupuesto eliminado');
}
Response::error('Método no permitido',405);
