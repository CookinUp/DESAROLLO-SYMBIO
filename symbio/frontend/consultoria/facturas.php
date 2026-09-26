<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();
$clientId=(int)($user['clientId']??0);

// Extraer ID de la URL en cualquier método
function getIdFromUrl(){
    $uri=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
    $segs=explode('/',$uri);
    foreach($segs as $i=>$s){
        if($s==='facturas'&&isset($segs[$i+1])&&is_numeric($segs[$i+1])){
            return (int)$segs[$i+1];
        }
    }
    return (int)($_GET['id']??0);
}

function getNextFacturaNumero($clientId,$prefix='FAC'){
    $year=date('Y');
    $last=Database::get("SELECT numero FROM consultoria_facturas WHERE client_id=? AND numero LIKE ? ORDER BY id DESC LIMIT 1",[$clientId,"$prefix-$year-%"]);
    if($last){preg_match('/(\d+)$/',$last['numero'],$m);$n=(int)($m[1]??0)+1;}else{$n=1;}
    return "$prefix-$year-".str_pad($n,3,'0',STR_PAD_LEFT);
}

if($method==='GET'){
    $id=getIdFromUrl();
    if($id){
        $f=Database::get("SELECT f.*,bc.name as business_client_name,r.name as restaurant_name FROM consultoria_facturas f LEFT JOIN business_clients bc ON f.business_client_id=bc.id LEFT JOIN restaurants r ON f.restaurant_id=r.id WHERE f.id=? AND f.client_id=? AND f.is_active=1",[$id,$clientId]);
        if(!$f)Response::notFound('Factura no encontrada');
        $albaranes=Database::all("SELECT * FROM consultoria_albaranes WHERE factura_id=? AND client_id=?",[$id,$clientId]);
        Response::success(['factura'=>$f,'albaranes'=>$albaranes]);
    }
    $bcId=getParam('business_client_id','');$estado=getParam('estado','');
    $where='WHERE f.client_id=? AND f.is_active=1';$params=[$clientId];
    if($bcId){$where.=' AND f.business_client_id=?';$params[]=$bcId;}
    if($estado){$where.=' AND f.estado=?';$params[]=$estado;}
    $facturas=Database::all("SELECT f.*,bc.name as business_client_name,r.name as restaurant_name FROM consultoria_facturas f LEFT JOIN business_clients bc ON f.business_client_id=bc.id LEFT JOIN restaurants r ON f.restaurant_id=r.id $where ORDER BY f.fecha DESC",$params);
    Response::success(['facturas'=>$facturas]);
}

if($method==='POST'){
    $body=getBody();
    $esRectificativa=!empty($body['facturaOriginalId']);
    $prefix=$esRectificativa?'RECT':'FAC';
    $numero=getNextFacturaNumero($clientId,$prefix);
    $sub=(float)($body['subtotal']??0);
    $ivaPct=(float)($body['ivaPorcentaje']??0);
    $iva=$sub*$ivaPct/100;
    if($esRectificativa){$sub=-abs($sub);$iva=-abs($iva);}
    Database::run("INSERT INTO consultoria_facturas (client_id,business_client_id,restaurant_id,numero,fecha,fecha_vencimiento,descripcion,subtotal,iva_porcentaje,iva_importe,total,estado,notas,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [$clientId,$body['businessClientId']??null,$body['restaurantId']??null,$numero,$body['fecha']??date('Y-m-d'),$body['fechaVencimiento']??null,sanitize($body['descripcion']??''),$sub,$ivaPct,$iva,$sub+$iva,$body['estado']??'pendiente',sanitize($body['notas']??''),$user['email']]);
    $newId=(int)Database::lastInsertId();
    if(!empty($body['albaranes'])&&is_array($body['albaranes'])){
        foreach($body['albaranes'] as $albId){
            Database::run('UPDATE consultoria_albaranes SET facturado=1,factura_id=?,updated_at=NOW() WHERE id=? AND client_id=?',[$newId,(int)$albId,$clientId]);
        }
    }
    if($esRectificativa){
        Database::run("UPDATE consultoria_facturas SET estado='anulada',updated_at=NOW() WHERE id=? AND client_id=?",[$body['facturaOriginalId'],$clientId]);
        Database::run('UPDATE consultoria_albaranes SET facturado=0,factura_id=NULL,updated_at=NOW() WHERE factura_id=? AND client_id=?',[$body['facturaOriginalId'],$clientId]);
    }
    Response::success(['id'=>$newId,'numero'=>$numero,'esRectificativa'=>$esRectificativa],'Factura creada',201);
}

if($method==='PUT'){
    // Detectar acción cerrar-periodo por URI
    $uri=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
    if(strpos($uri,'cerrar-periodo')!==false){
        $body=getBody();
        $fechaHasta=$body['fechaHasta']??date('Y-m-d');
        Database::run("UPDATE consultoria_facturas SET estado='cerrada',updated_at=NOW() WHERE client_id=? AND estado='pagada' AND fecha<=? AND is_active=1",[$clientId,$fechaHasta]);
        Response::success([],'Período cerrado correctamente');
    }
    $id=getIdFromUrl();if(!$id)Response::error('ID requerido',400);
    $body=getBody();
    $f=Database::get('SELECT * FROM consultoria_facturas WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$f)Response::notFound('Factura no encontrada');
    if(!empty($body['accion'])&&$body['accion']==='anular'){
        Database::run("UPDATE consultoria_facturas SET estado='anulada',updated_at=NOW() WHERE id=?",[$id]);
        Database::run('UPDATE consultoria_albaranes SET facturado=0,factura_id=NULL,updated_at=NOW() WHERE factura_id=? AND client_id=?',[$id,$clientId]);
        Response::success(['id'=>$id],'Factura anulada');
    }
    Database::run("UPDATE consultoria_facturas SET estado=?,fecha_pago=?,notas=?,updated_at=NOW() WHERE id=?",
        [$body['estado']??$f['estado'],$body['fechaPago']??$f['fecha_pago'],sanitize($body['notas']??$f['notas']??''),$id]);
    Response::success([],'Factura actualizada');
}

if($method==='DELETE'){
    $id=getIdFromUrl();if(!$id)Response::error('ID requerido',400);
    $f=Database::get('SELECT * FROM consultoria_facturas WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$f)Response::notFound('Factura no encontrada');
    if(!in_array(trim($f['estado']??''),['borrador','anulada','cancelada','']))Response::error('Solo se pueden eliminar facturas en borrador, anuladas o canceladas.',400);
    Database::run('UPDATE consultoria_albaranes SET facturado=0,factura_id=NULL,updated_at=NOW() WHERE factura_id=? AND client_id=?',[$id,$clientId]);
    Database::run('UPDATE consultoria_facturas SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
    Response::success([],'Factura eliminada');
}
Response::error('Método no permitido',405);