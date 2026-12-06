<?php
require_once __DIR__.'/../config/bootstrap.php';
$user=Auth::authenticate();
if($user['role']!=='superadmin')Response::forbidden('Solo superadmin');
$method=$_SERVER['REQUEST_METHOD'];

function nextNumero(){
    $year=date('Y');
    $last=Database::get("SELECT numero FROM symbio_contratos WHERE numero LIKE ? ORDER BY id DESC LIMIT 1",["SYM-$year-%"]);
    if($last){$n=(int)substr($last['numero'],-3)+1;}else{$n=1;}
    return "SYM-$year-".str_pad($n,3,'0',STR_PAD_LEFT);
}

if($method==='GET'){
    $id=getParam('id','');
    if($id&&is_numeric($id)){
        $c=Database::get("SELECT sc.*,c.company_name,c.nombre_comercial,c.tax_id,c.address,c.city,c.province,c.postal_code,c.country,c.phone,c.email,c.logo_url FROM symbio_contratos sc LEFT JOIN clients c ON sc.client_id=c.id WHERE sc.id=?",[(int)$id]);
        if(!$c)Response::notFound('Contrato no encontrado');
        Response::success(['contrato'=>$c]);
    }
    $clientId=getParam('client_id','');
    $firmado=getParam('firmado','');
    $search=getParam('search','');
    $page=max(1,(int)getParam('page',1));
    $limit=20;$offset=($page-1)*$limit;
    $where='WHERE 1=1';$params=[];
    if($clientId){$where.=' AND sc.client_id=?';$params[]=(int)$clientId;}
    if($firmado!==''){$where.=' AND sc.firmado=?';$params[]=(int)$firmado;}
    if($search){$where.=' AND (sc.numero LIKE ? OR c.company_name LIKE ?)';$params[]="%$search%";$params[]="%$search%";}
    $total=Database::get("SELECT COUNT(*) as n FROM symbio_contratos sc LEFT JOIN clients c ON sc.client_id=c.id $where",$params)['n'];
    $contratos=Database::all("SELECT sc.*,c.company_name FROM symbio_contratos sc LEFT JOIN clients c ON sc.client_id=c.id $where ORDER BY sc.created_at DESC LIMIT $limit OFFSET $offset",$params);
    Response::success(['contratos'=>$contratos,'total'=>$total,'page'=>$page,'pages'=>ceil($total/$limit)]);
}

if($method==='POST'){
    $body=getBody();
    $numero=nextNumero();
    Database::run("INSERT INTO symbio_contratos (numero,client_id,license_id,fecha_contrato,fecha_inicio,fecha_fin,plan_nombre,precio_mensual_base,precio_mensual,precio_anual,max_restaurantes,incluye_appcc,incluye_consultoria,precio_appcc,precio_consultoria_mod,permanencia_meses,forma_pago,firmado,fecha_firma,firmado_por,firmado_cargo,firmado_dni,lugar_firma,notas,clausulas_adicionales,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [$numero,(int)($body['clientId']??0),!empty($body['licenseId'])?(int)$body['licenseId']:null,
         $body['fechaContrato']??date('Y-m-d'),$body['fechaInicio']??null,$body['fechaFin']??null,
         sanitize($body['planNombre']??''),$body['precioMensualBase']??null,$body['precioMensual']??null,$body['precioAnual']??null,
         !empty($body['maxRestaurantes'])?(int)$body['maxRestaurantes']:null,
         (int)($body['incluyeAppcc']??0),(int)($body['incluyeConsultoria']??0),
         $body['precioAppcc']??25,$body['precioConsultoriaMod']??18,
         (int)($body['permanenciaMeses']??12),sanitize($body['formaPago']??'Transferencia bancaria'),
         (int)($body['firmado']??0),$body['fechaFirma']??null,sanitize($body['firmadoPor']??''),
         sanitize($body['firmadoCargo']??''),sanitize($body['firmadoDni']??''),sanitize($body['lugarFirma']??''),
         sanitize($body['notas']??''),sanitize($body['clausulasAdicionales']??''),
         $user['email']??'superadmin']);
    $newId=(int)Database::lastInsertId();
    Response::success(['id'=>$newId,'numero'=>$numero],'Contrato creado',201);
}

if($method==='PUT'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $body=getBody();
    Database::run("UPDATE symbio_contratos SET client_id=?,license_id=?,fecha_contrato=?,fecha_inicio=?,fecha_fin=?,plan_nombre=?,precio_mensual_base=?,precio_mensual=?,precio_anual=?,max_restaurantes=?,incluye_appcc=?,incluye_consultoria=?,precio_appcc=?,precio_consultoria_mod=?,permanencia_meses=?,forma_pago=?,firmado=?,fecha_firma=?,firmado_por=?,firmado_cargo=?,firmado_dni=?,lugar_firma=?,notas=?,clausulas_adicionales=?,updated_at=NOW() WHERE id=?",
        [(int)($body['clientId']??0),!empty($body['licenseId'])?(int)$body['licenseId']:null,
         $body['fechaContrato']??date('Y-m-d'),$body['fechaInicio']??null,$body['fechaFin']??null,
         sanitize($body['planNombre']??''),$body['precioMensualBase']??null,$body['precioMensual']??null,$body['precioAnual']??null,
         !empty($body['maxRestaurantes'])?(int)$body['maxRestaurantes']:null,
         (int)($body['incluyeAppcc']??0),(int)($body['incluyeConsultoria']??0),
         $body['precioAppcc']??25,$body['precioConsultoriaMod']??18,
         (int)($body['permanenciaMeses']??12),sanitize($body['formaPago']??'Transferencia bancaria'),
         (int)($body['firmado']??0),$body['fechaFirma']??null,sanitize($body['firmadoPor']??''),sanitize($body['firmadoCargo']??''),sanitize($body['firmadoDni']??''),sanitize($body['lugarFirma']??''),
         sanitize($body['notas']??''),sanitize($body['clausulasAdicionales']??''),$id]);
    Response::success([],'Contrato actualizado');
}

if($method==='DELETE'){
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    Response::json(['error'=>'El borrado está deshabilitado para evitar eliminar contratos históricos','code'=>'LOGICAL_DELETE_NOT_AVAILABLE'],409);
}
Response::error('Método no permitido',405);
