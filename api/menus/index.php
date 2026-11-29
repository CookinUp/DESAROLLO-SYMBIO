<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';

if($method==='GET'){
    $search=getParam('search','');$page=max(1,(int)getParam('page',1));$limit=min(50,max(1,(int)getParam('limit',20)));$offset=($page-1)*$limit;
    if($isSA){
        $where='WHERE me.is_active=1';$params=[];
    }else{
        $where='WHERE me.client_id=? AND me.is_active=1';$params=[$clientId];
    }
    // Staff: sin acceso | Chef: solo menús de su restaurante
    $userRole=$user['role']??'';$userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;
    if($userRole==='staff')Response::forbidden('El rol staff no tiene acceso al módulo de menús');
    if($userRole==='chef'&&$userRestId>0){$where.=' AND me.restaurant_id=?';$params[]=$userRestId;}
    if($search){$where.=' AND me.nombre_evento LIKE ?';$params[]="%$search%";}
    $filterRestId=(int)getParam('restaurant_id',0);
    if($filterRestId){$where.=' AND me.restaurant_id=?';$params[]=$filterRestId;}
    $menus=Database::all("SELECT me.*,r.name as restaurant_name,bc.name as client_name,me.cliente_nombre FROM menus_eventos me LEFT JOIN restaurants r ON me.restaurant_id=r.id LEFT JOIN business_clients bc ON me.business_client_id=bc.id $where ORDER BY me.fecha_evento DESC,me.id DESC LIMIT $limit OFFSET $offset",$params);
    $total=Database::get("SELECT COUNT(*) as cnt FROM menus_eventos me $where",$params);
    Response::success(['menus'=>$menus,'total'=>(int)$total['cnt'],'page'=>$page,'limit'=>$limit]);
}
if($method==='POST'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $body=getBody();$nombre=sanitize($body['nombreEvento']??'');if(!$nombre)Response::error('El nombre del evento es requerido',400);
    Database::run("INSERT INTO menus_eventos (client_id,restaurant_id,business_client_id,created_by,nombre_evento,fecha_evento,n_personas,lugar_evento,es_catering,coste_ingreso_comida,coste_ingreso_bebida,asignacion_bebidas,iva_alimentacion,iva_bebidas,descuento,pvp_recomendado,datos_adicionales,alergias_restricciones,cliente_nombre,cliente_cif,cliente_telefono,cliente_email,cliente_direccion,estado_evento,estado_presupuesto) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [$clientId,!empty($body['restaurantId'])?(int)$body['restaurantId']:null,!empty($body['businessClientId'])?(int)$body['businessClientId']:null,$user['email'],$nombre,
         !empty($body['fechaEvento'])?$body['fechaEvento']:null,(int)($body['nPersonas']??1),sanitize($body['lugarEvento']??''),
         isset($body['esCatering'])?(int)$body['esCatering']:0,(float)($body['costeIngresoComida']??21),(float)($body['costeIngresoBebida']??50),
         (float)($body['asignacionBebidas']??0),(float)($body['ivaAlimentacion']??10),(float)($body['ivaBebidas']??21),
         (float)($body['descuento']??0),(float)($body['pvpRecomendado']??0),sanitize($body['datosAdicionales']??''),
         sanitize($body['alergias_restricciones']??''),sanitize($body['clienteNombre']??''),sanitize($body['clienteCif']??''),
         sanitize($body['clienteTelefono']??''),sanitize($body['clienteEmail']??''),sanitize($body['clienteDireccion']??''),
         in_array($body['estadoEvento']??'',['activo','finalizado','cancelado'])?$body['estadoEvento']:'activo',
         in_array($body['estadoPresupuesto']??'',['borrador','enviado','aceptado','rechazado'])?$body['estadoPresupuesto']:'borrador']);
    $newId=(int)Database::lastInsertId();
    logActivity($user['id'],$clientId,'create_menu','menu',$newId);
    Response::success(['id'=>$newId],'Menú creado correctamente',201);
}
Response::error('Metodo no permitido',405);
