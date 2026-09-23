<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);
if(!($user['mod_consultoria']??0))Response::forbidden('Módulo de consultoría no activado');

function ct($val,$default=''){return trim((string)($val??$default));}

function decodeRow(array $row): array {
    foreach($row as $k=>$v){
        if(is_string($v)) $row[$k]=html_entity_decode(html_entity_decode($v,ENT_QUOTES|ENT_HTML5,'UTF-8'),ENT_QUOTES|ENT_HTML5,'UTF-8');
    }
    return $row;
}

$segments=explode('/',trim(parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH),'/'));
$id=null;
foreach($segments as $i=>$s){if($s==='presupuestos'&&isset($segments[$i+1])&&is_numeric($segments[$i+1])){$id=(int)$segments[$i+1];break;}}

if($method==='GET'){
    if($id){
        $p=Database::get('SELECT * FROM consultoria_presupuestos WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
        if(!$p)Response::notFound('Presupuesto no encontrado');
        $p=decodeRow($p);
        $det=Database::all('SELECT * FROM consultoria_presupuesto_detalle WHERE presupuesto_id=? ORDER BY sort_order',[$id]);
        $det=array_map('decodeRow',$det);
        if($p['business_client_id']){
            $bc=Database::get('SELECT name FROM business_clients WHERE id=?',[$p['business_client_id']]);
            $p['client_name']=html_entity_decode($bc['name']??'',ENT_QUOTES|ENT_HTML5,'UTF-8');
        }
        Response::success(['presupuesto'=>$p,'detalle'=>$det]);
    }
    $list=Database::all("SELECT p.*,bc.name as client_name FROM consultoria_presupuestos p LEFT JOIN business_clients bc ON p.business_client_id=bc.id WHERE p.client_id=? AND p.is_active=1 ORDER BY p.created_at DESC",[$clientId]);
    $list=array_map('decodeRow',$list);
    Response::success(['presupuestos'=>$list]);
}

if($method==='POST'){
    $body=getBody();
    $titulo=ct($body['titulo']??'');
    if(!$titulo)Response::error('El título es requerido',400);

    $year=date('Y');
    $last=Database::get("SELECT numero FROM consultoria_presupuestos WHERE client_id=? AND numero LIKE ? ORDER BY id DESC LIMIT 1",[$clientId,"PRES-$year-%"]);
    $num=1;
    if($last){preg_match('/(\d+)$/',$last['numero'],$m);$num=(int)($m[1]??0)+1;}
    $numero="PRES-$year-".str_pad($num,4,'0',STR_PAD_LEFT);

    Database::run("INSERT INTO consultoria_presupuestos (client_id,business_client_id,restaurant_id,numero,titulo,descripcion_breve,resumen_ejecutivo,alcance_servicio,contenido_propuesta,memoria_operaciones,condiciones,condiciones_pago,condiciones_calendario,condiciones_modificaciones,condiciones_validez,condiciones_garantia,fecha,dias_trabajo,validez_hasta,subtotal,iva_porcentaje,iva_importe,total,estado,entregado,aceptado,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [$clientId,
         !empty($body['businessClientId'])?(int)$body['businessClientId']:null,
         !empty($body['restaurantId'])?(int)$body['restaurantId']:null,
         $numero,$titulo,
         ct($body['descripcionBreve']??''),
         ct($body['resumenEjecutivo']??''),
         ct($body['alcanceServicio']??''),
         ct($body['contenidoPropuesta']??''),
         ct($body['memoriaOperaciones']??''),
         ct($body['condiciones']??''),
         ct($body['condicionesPago']??''),
         ct($body['condicionesCalendario']??''),
         ct($body['condicionesModificaciones']??''),
         ct($body['condicionesValidez']??''),
         ct($body['condicionesGarantia']??''),
         $body['fecha']??date('Y-m-d'),
         !empty($body['diasTrabajo'])?(int)$body['diasTrabajo']:null,
         !empty($body['validezHasta'])?$body['validezHasta']:null,
         (float)($body['subtotal']??0),
         (float)($body['ivaPorcentaje']??21),
         (float)($body['ivaImporte']??0),
         (float)($body['total']??0),
         ct($body['estado']??'borrador'),
         isset($body['entregado'])?(int)$body['entregado']:0,
         isset($body['aceptado'])?(int)$body['aceptado']:0,
         $user['email']]);
    $newId=(int)Database::lastInsertId();

    if(!empty($body['detalle'])&&is_array($body['detalle'])){
        foreach($body['detalle'] as $i=>$d){
            $qty=(float)($d['cantidad']??1);$pu=(float)($d['precioUnitario']??0);$sub=round($qty*$pu,2);
            Database::run("INSERT INTO consultoria_presupuesto_detalle (presupuesto_id,servicio_id,descripcion,categoria,cantidad,precio_unitario,subtotal,iva_porcentaje,total,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?)",
                [$newId,!empty($d['servicioId'])?(int)$d['servicioId']:null,ct($d['descripcion']??''),ct($d['categoria']??''),$qty,$pu,$sub,(float)($d['ivaPorcentaje']??21),$sub,$i+1]);
        }
    }
    Response::success(['id'=>$newId,'numero'=>$numero],'Presupuesto creado correctamente',201);
}

if($method==='PUT'&&$id){
    $p=Database::get('SELECT * FROM consultoria_presupuestos WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$p)Response::notFound('Presupuesto no encontrado');
    $body=getBody();
    Database::run("UPDATE consultoria_presupuestos SET business_client_id=?,restaurant_id=?,titulo=?,descripcion_breve=?,resumen_ejecutivo=?,alcance_servicio=?,contenido_propuesta=?,memoria_operaciones=?,condiciones=?,condiciones_pago=?,condiciones_calendario=?,condiciones_modificaciones=?,condiciones_validez=?,condiciones_garantia=?,fecha=?,dias_trabajo=?,validez_hasta=?,subtotal=?,iva_porcentaje=?,iva_importe=?,total=?,estado=?,entregado=?,aceptado=?,updated_at=NOW() WHERE id=?",
        [!empty($body['businessClientId'])?(int)$body['businessClientId']:null,
         !empty($body['restaurantId'])?(int)$body['restaurantId']:null,
         ct($body['titulo']??$p['titulo']),
         ct($body['descripcionBreve']??''),
         ct($body['resumenEjecutivo']??''),
         ct($body['alcanceServicio']??''),
         ct($body['contenidoPropuesta']??''),
         ct($body['memoriaOperaciones']??''),
         ct($body['condiciones']??''),
         ct($body['condicionesPago']??''),
         ct($body['condicionesCalendario']??''),
         ct($body['condicionesModificaciones']??''),
         ct($body['condicionesValidez']??''),
         ct($body['condicionesGarantia']??''),
         $body['fecha']??$p['fecha'],
         !empty($body['diasTrabajo'])?(int)$body['diasTrabajo']:null,
         !empty($body['validezHasta'])?$body['validezHasta']:null,
         (float)($body['subtotal']??0),
         (float)($body['ivaPorcentaje']??21),
         (float)($body['ivaImporte']??0),
         (float)($body['total']??0),
         ct($body['estado']??'borrador'),
         isset($body['entregado'])?(int)$body['entregado']:0,
         isset($body['aceptado'])?(int)$body['aceptado']:0,
         $id]);

    Database::run('DELETE FROM consultoria_presupuesto_detalle WHERE presupuesto_id=?',[$id]);
    if(!empty($body['detalle'])&&is_array($body['detalle'])){
        foreach($body['detalle'] as $i=>$d){
            $qty=(float)($d['cantidad']??1);$pu=(float)($d['precioUnitario']??0);$sub=round($qty*$pu,2);
            Database::run("INSERT INTO consultoria_presupuesto_detalle (presupuesto_id,servicio_id,descripcion,categoria,cantidad,precio_unitario,subtotal,iva_porcentaje,total,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?)",
                [$id,!empty($d['servicioId'])?(int)$d['servicioId']:null,ct($d['descripcion']??''),ct($d['categoria']??''),$qty,$pu,$sub,(float)($d['ivaPorcentaje']??21),$sub,$i+1]);
        }
    }
    Response::success([],'Presupuesto actualizado correctamente');
}

if($method==='DELETE'&&$id){
    $p=Database::get('SELECT id FROM consultoria_presupuestos WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$p)Response::notFound('Presupuesto no encontrado');
    Database::run('UPDATE consultoria_presupuestos SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
    Response::success([],'Presupuesto eliminado');
}

Response::error('Método no permitido',405);