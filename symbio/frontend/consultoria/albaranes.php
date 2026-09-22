<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();
$clientId=(int)($user['clientId']??0);

function getNextAlbaranNumero($clientId){
    $year=date('Y');
    $last=Database::get("SELECT numero FROM consultoria_albaranes WHERE client_id=? AND numero LIKE ? ORDER BY id DESC LIMIT 1",[$clientId,"ALB-$year-%"]);
    if($last){preg_match('/(\d+)$/',$last['numero'],$m);$n=(int)($m[1]??0)+1;}else{$n=1;}
    return "ALB-$year-".str_pad($n,3,'0',STR_PAD_LEFT);
}

if($method==='GET'){
    $id=(int)($_GET['id']??0);
    if($id){
        $a=Database::get("SELECT a.*,bc.name as business_client_name,r.name as restaurant_name FROM consultoria_albaranes a LEFT JOIN business_clients bc ON a.business_client_id=bc.id LEFT JOIN restaurants r ON a.restaurant_id=r.id WHERE a.id=? AND a.client_id=? AND a.is_active=1",[$id,$clientId]);
        if(!$a)Response::notFound('Albarán no encontrado');
        $lineas=Database::all("SELECT * FROM consultoria_albaran_lineas WHERE albaran_id=? ORDER BY sort_order",[$id]);
        Response::success(['albaran'=>$a,'lineas'=>$lineas]);
    }
    $bcId=getParam('business_client_id','');$facturado=getParam('facturado','');
    $where='WHERE a.client_id=? AND a.is_active=1';$params=[$clientId];
    if($bcId){$where.=' AND a.business_client_id=?';$params[]=$bcId;}
    if($facturado!==''){$where.=' AND a.facturado=?';$params[]=(int)$facturado;}
    $albaranes=Database::all("SELECT a.*,bc.name as business_client_name,r.name as restaurant_name FROM consultoria_albaranes a LEFT JOIN business_clients bc ON a.business_client_id=bc.id LEFT JOIN restaurants r ON a.restaurant_id=r.id $where ORDER BY a.fecha DESC",$params);
    Response::success(['albaranes'=>$albaranes]);
}
if($method==='POST'){
    $body=getBody();
    $numero=getNextAlbaranNumero($clientId);
    $sub=(float)($body['subtotal']??0);$ivaPct=(float)($body['ivaPorcentaje']??0);$iva=$sub*$ivaPct/100;
    Database::run("INSERT INTO consultoria_albaranes (client_id,business_client_id,restaurant_id,numero,fecha,descripcion,subtotal,iva_porcentaje,iva_importe,total,notas,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
        [$clientId,$body['businessClientId']??null,$body['restaurantId']??null,$numero,$body['fecha']??date('Y-m-d'),sanitize($body['descripcion']??''),$sub,$ivaPct,$iva,$sub+$iva,sanitize($body['notas']??''),$user['email']]);
    $newId=(int)Database::lastInsertId();
    if(!empty($body['lineas'])&&is_array($body['lineas'])){
        foreach($body['lineas'] as $i=>$l){
            $lsub=(float)($l['cantidad']??1)*(float)($l['precioUnitario']??0);
            Database::run("INSERT INTO consultoria_albaran_lineas (albaran_id,trabajo_id,descripcion,cantidad,precio_unitario,subtotal,sort_order) VALUES (?,?,?,?,?,?,?)",
                [$newId,$l['trabajoId']??null,sanitize($l['descripcion']??''),$l['cantidad']??1,$l['precioUnitario']??0,$lsub,$i+1]);
        }
    }
    Response::success(['id'=>$newId,'numero'=>$numero],'Albarán creado',201);
}
if($method==='PUT'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $body=getBody();
    $a=Database::get('SELECT * FROM consultoria_albaranes WHERE id=? AND client_id=? AND is_active=1 AND facturado=0',[$id,$clientId]);
    if(!$a)Response::notFound('Albarán no encontrado o ya facturado');
    $sub=(float)($body['subtotal']??$a['subtotal']);$ivaPct=(float)($body['ivaPorcentaje']??$a['iva_porcentaje']);$iva=$sub*$ivaPct/100;
    Database::run("UPDATE consultoria_albaranes SET business_client_id=?,restaurant_id=?,fecha=?,descripcion=?,subtotal=?,iva_porcentaje=?,iva_importe=?,total=?,notas=?,updated_at=NOW() WHERE id=?",
        [$body['businessClientId']??$a['business_client_id'],$body['restaurantId']??$a['restaurant_id'],$body['fecha']??$a['fecha'],sanitize($body['descripcion']??$a['descripcion']??''),$sub,$ivaPct,$iva,$sub+$iva,sanitize($body['notas']??$a['notas']??''),$id]);
    if(isset($body['lineas'])&&is_array($body['lineas'])){
        Database::run('DELETE FROM consultoria_albaran_lineas WHERE albaran_id=?',[$id]);
        foreach($body['lineas'] as $i=>$l){
            $lsub=(float)($l['cantidad']??1)*(float)($l['precioUnitario']??0);
            Database::run("INSERT INTO consultoria_albaran_lineas (albaran_id,trabajo_id,descripcion,cantidad,precio_unitario,subtotal,sort_order) VALUES (?,?,?,?,?,?,?)",
                [$id,$l['trabajoId']??null,sanitize($l['descripcion']??''),$l['cantidad']??1,$l['precioUnitario']??0,$lsub,$i+1]);
        }
    }
    Response::success([],'Albarán actualizado');
}
if($method==='DELETE'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $a=Database::get('SELECT * FROM consultoria_albaranes WHERE id=? AND client_id=? AND is_active=1 AND facturado=0',[$id,$clientId]);
    if(!$a)Response::notFound('Albarán no encontrado o ya facturado');
    Database::run('UPDATE consultoria_albaranes SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
    Response::success([],'Albarán eliminado');
}
Response::error('Método no permitido',405);
