<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::requireSuperAdmin();

function nextFacNum(){
    $year=date('Y');
    $last=Database::get("SELECT numero FROM symbio_facturas WHERE numero LIKE ? ORDER BY id DESC LIMIT 1",["SFAC-$year-%"]);
    if($last){preg_match('/(\d+)$/',$last['numero'],$m);$n=(int)($m[1]??0)+1;}else{$n=1;}
    return "SFAC-$year-".str_pad($n,3,'0',STR_PAD_LEFT);
}

if($method==='GET'){
    $id=(int)($_GET['id']??0);
    if($id){
        $f=Database::get("SELECT f.*,c.company_name,c.email as client_email,c.tax_id,c.address,c.city,c.phone FROM symbio_facturas f JOIN clients c ON f.client_id=c.id WHERE f.id=? AND f.is_active=1",[$id]);
        if(!$f)Response::notFound('Factura no encontrada');
        $detalle=Database::all("SELECT * FROM symbio_factura_lineas WHERE factura_id=? ORDER BY sort_order",[$id]);
        Response::success(['factura'=>$f,'detalle'=>$detalle]);
    }
    $clientId=getParam('client_id','');$estado=getParam('estado','');
    $where='WHERE f.is_active=1';$params=[];
    if($clientId){$where.=' AND f.client_id=?';$params[]=$clientId;}
    if($estado){$where.=' AND f.estado=?';$params[]=$estado;}
    $facturas=Database::all("SELECT f.*,c.company_name FROM symbio_facturas f JOIN clients c ON f.client_id=c.id $where ORDER BY f.fecha DESC",$params);
    // Totales
    $totales=Database::get("SELECT SUM(total) as total_facturado,SUM(CASE WHEN estado='pagada' THEN total ELSE 0 END) as total_cobrado,SUM(CASE WHEN estado='pendiente' THEN total ELSE 0 END) as total_pendiente FROM symbio_facturas WHERE is_active=1".($clientId?" AND client_id=$clientId":''));
    Response::success(['facturas'=>$facturas,'totales'=>$totales]);
}
if($method==='POST'){
    $body=getBody();
    $clientId=(int)($body['clientId']??0);if(!$clientId)Response::error('Cliente requerido',400);
    $numero=nextFacNum();
    $sub=(float)($body['subtotal']??0);$ivaPct=(float)($body['ivaPorcentaje']??21);$iva=$sub*$ivaPct/100;
    $clienteNombre=sanitize($body['clienteNombre']??'');
    $clienteNif=sanitize($body['clienteNif']??'');
    $clienteDireccion=sanitize($body['clienteDireccion']??'');
    $clienteEmail=sanitize($body['clienteEmail']??'');
    $metodoPago=sanitize($body['metodoPago']??'');
    Database::run("INSERT INTO symbio_facturas (client_id,license_id,numero,fecha,fecha_vencimiento,descripcion,subtotal,iva_porcentaje,iva_importe,total,estado,notas,cliente_nombre,cliente_nif,cliente_direccion,cliente_email,metodo_pago,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [$clientId,$body['licenseId']??null,$numero,$body['fecha']??date('Y-m-d'),$body['fechaVencimiento']??null,sanitize($body['concepto']??''),$sub,$ivaPct,$iva,$sub+$iva,$body['estado']??'pendiente',sanitize($body['notas']??''),$clienteNombre,$clienteNif,$clienteDireccion,$clienteEmail,$metodoPago,$user['email']]);
    $newId=(int)Database::lastInsertId();
    if(!empty($body['detalle'])&&is_array($body['detalle'])){
        foreach($body['detalle'] as $i=>$d){
            $dsub=(float)($d['cantidad']??1)*(float)($d['precioUnitario']??0);
            Database::run("INSERT INTO symbio_factura_lineas (factura_id,descripcion,cantidad,precio_unitario,subtotal,sort_order) VALUES (?,?,?,?,?,?)",
                [$newId,sanitize($d['descripcion']??''),$d['cantidad']??1,$d['precioUnitario']??0,$dsub,$i+1]);
        }
    }
    Response::success(['id'=>$newId,'numero'=>$numero],'Factura creada',201);
}
if($method==='PUT'){
    // Cerrar período
    $uri=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
    if(strpos($uri,'cerrar-periodo')!==false){
        $body=getBody();
        $fechaHasta=$body['fechaHasta']??date('Y-m-d');
        Database::run("UPDATE symbio_facturas SET estado='cerrada',updated_at=NOW() WHERE estado='pagada' AND fecha<=? AND is_active=1",[$fechaHasta]);
        Response::success([],'Período cerrado correctamente');
    }
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $body=getBody();
    $f=Database::get('SELECT * FROM symbio_facturas WHERE id=? AND is_active=1',[$id]);
    if(!$f)Response::notFound('Factura no encontrada');
    // Anular factura
    if(!empty($body['accion'])&&$body['accion']==='anular'){
        Database::run("UPDATE symbio_facturas SET estado='anulada',updated_at=NOW() WHERE id=?",[$id]);
        Response::success(['id'=>$id],'Factura anulada');
    }
    Database::run("UPDATE symbio_facturas SET estado=?,fecha_pago=?,metodo_pago=?,notas=?,updated_at=NOW() WHERE id=?",
        [$body['estado']??$f['estado'],$body['fechaPago']??$f['fecha_pago'],sanitize($body['metodoPago']??$f['metodo_pago']??''),sanitize($body['notas']??$f['notas']??''),$id]);
    Response::success([],'Factura actualizada');
}
if($method==='DELETE'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $f=Database::get('SELECT estado FROM symbio_facturas WHERE id=? AND is_active=1',[$id]);
    if(!$f)Response::notFound('Factura no encontrada');
    if(!in_array(trim($f['estado']??''),['borrador','anulada','']))Response::error('Solo se pueden eliminar facturas en borrador o anuladas.',400);
    Database::run('UPDATE symbio_facturas SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
    Response::success([],'Factura eliminada');
}
Response::error('Método no permitido',405);
