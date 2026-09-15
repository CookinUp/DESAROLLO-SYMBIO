<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::requireSuperAdmin();

function nextPresNum(){
    $year=date('Y');
    $last=Database::get("SELECT numero FROM symbio_presupuestos WHERE numero LIKE ? ORDER BY id DESC LIMIT 1",["SPRES-$year-%"]);
    if($last){preg_match('/(\d+)$/',$last['numero'],$m);$n=(int)($m[1]??0)+1;}else{$n=1;}
    return "SPRES-$year-".str_pad($n,3,'0',STR_PAD_LEFT);
}

if($method==='GET'){
    $id=(int)($_GET['id']??0);
    if($id){
        $p=Database::get("SELECT p.*,c.company_name,c.email as client_email,c.tax_id,c.address,c.city,c.phone FROM symbio_presupuestos p JOIN clients c ON p.client_id=c.id WHERE p.id=? AND p.is_active=1",[$id]);
        if(!$p)Response::notFound('Presupuesto no encontrado');
        $detalle=Database::all("SELECT * FROM symbio_presupuesto_detalle WHERE presupuesto_id=? ORDER BY sort_order",[$id]);
        Response::success(['presupuesto'=>$p,'detalle'=>$detalle]);
    }
    $clientId=getParam('client_id','');
    $where='WHERE p.is_active=1';$params=[];
    if($clientId){$where.=' AND p.client_id=?';$params[]=$clientId;}
    $presupuestos=Database::all("SELECT p.*,c.company_name FROM symbio_presupuestos p JOIN clients c ON p.client_id=c.id $where ORDER BY p.created_at DESC",$params);
    Response::success(['presupuestos'=>$presupuestos]);
}
if($method==='POST'){
    $body=getBody();
    $titulo=sanitize($body['titulo']??'');if(!$titulo)Response::error('Título requerido',400);
    $clientId=(int)($body['clientId']??0);if(!$clientId)Response::error('Cliente requerido',400);
    $numero=nextPresNum();
    $sub=(float)($body['subtotal']??0);$ivaPct=(float)($body['ivaPorcentaje']??21);$iva=$sub*$ivaPct/100;
    Database::run("INSERT INTO symbio_presupuestos (client_id,license_id,numero,titulo,descripcion,fecha,validez_hasta,subtotal,iva_porcentaje,iva_importe,total,estado,notas,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [$clientId,$body['licenseId']??null,$numero,$titulo,sanitize($body['descripcion']??''),$body['fecha']??date('Y-m-d'),$body['validezHasta']??null,$sub,$ivaPct,$iva,$sub+$iva,$body['estado']??'borrador',sanitize($body['notas']??''),$user['email']]);
    $newId=(int)Database::lastInsertId();
    if(!empty($body['detalle'])&&is_array($body['detalle'])){
        foreach($body['detalle'] as $i=>$d){
            $dsub=(float)($d['cantidad']??1)*(float)($d['precioUnitario']??0);
            $diva=$dsub*(float)($d['ivaPorcentaje']??21)/100;
            Database::run("INSERT INTO symbio_presupuesto_detalle (presupuesto_id,descripcion,cantidad,precio_unitario,subtotal,iva_porcentaje,total,sort_order) VALUES (?,?,?,?,?,?,?,?)",
                [$newId,sanitize($d['descripcion']??''),$d['cantidad']??1,$d['precioUnitario']??0,$dsub,$d['ivaPorcentaje']??21,$dsub+$diva,$i+1]);
        }
    }
    Response::success(['id'=>$newId,'numero'=>$numero],'Presupuesto creado',201);
}
if($method==='PUT'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $body=getBody();
    $p=Database::get('SELECT * FROM symbio_presupuestos WHERE id=? AND is_active=1',[$id]);
    if(!$p)Response::notFound('Presupuesto no encontrado');
    $sub=(float)($body['subtotal']??$p['subtotal']);$ivaPct=(float)($body['ivaPorcentaje']??$p['iva_porcentaje']);$iva=$sub*$ivaPct/100;
    Database::run("UPDATE symbio_presupuestos SET titulo=?,descripcion=?,fecha=?,validez_hasta=?,subtotal=?,iva_porcentaje=?,iva_importe=?,total=?,estado=?,notas=?,updated_at=NOW() WHERE id=?",
        [sanitize($body['titulo']??$p['titulo']),sanitize($body['descripcion']??$p['descripcion']??''),$body['fecha']??$p['fecha'],$body['validezHasta']??$p['validez_hasta'],$sub,$ivaPct,$iva,$sub+$iva,$body['estado']??$p['estado'],sanitize($body['notas']??$p['notas']??''),$id]);
    if(isset($body['detalle'])&&is_array($body['detalle'])){
        Database::run('DELETE FROM symbio_presupuesto_detalle WHERE presupuesto_id=?',[$id]);
        foreach($body['detalle'] as $i=>$d){
            $dsub=(float)($d['cantidad']??1)*(float)($d['precioUnitario']??0);
            $diva=$dsub*(float)($d['ivaPorcentaje']??21)/100;
            Database::run("INSERT INTO symbio_presupuesto_detalle (presupuesto_id,descripcion,cantidad,precio_unitario,subtotal,iva_porcentaje,total,sort_order) VALUES (?,?,?,?,?,?,?,?)",
                [$id,sanitize($d['descripcion']??''),$d['cantidad']??1,$d['precioUnitario']??0,$dsub,$d['ivaPorcentaje']??21,$dsub+$diva,$i+1]);
        }
    }
    Response::success([],'Presupuesto actualizado');
}
if($method==='DELETE'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    Database::run('UPDATE symbio_presupuestos SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
    Response::success([],'Presupuesto eliminado');
}
Response::error('Método no permitido',405);
