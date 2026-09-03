<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de menú requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';

function getMenu(int $id, int $clientId, bool $isSA): ?array {
    $menu=$isSA?Database::get("SELECT me.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.phone as restaurant_phone,bc.name as client_name,bc.logo_url as client_logo,bc.nif as client_nif,bc.address as client_address,bc.city as client_city,bc.postal_code as client_postal,bc.country as client_country,bc.phone as client_phone,bc.email as client_email,bc.website as client_website FROM menus_eventos me LEFT JOIN restaurants r ON me.restaurant_id=r.id LEFT JOIN business_clients bc ON me.business_client_id=bc.id WHERE me.id=? AND me.is_active=1",[$id]):Database::get("SELECT me.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.phone as restaurant_phone,bc.name as client_name,bc.logo_url as client_logo,bc.nif as client_nif,bc.address as client_address,bc.city as client_city,bc.postal_code as client_postal,bc.country as client_country,bc.phone as client_phone,bc.email as client_email,bc.website as client_website FROM menus_eventos me LEFT JOIN restaurants r ON me.restaurant_id=r.id LEFT JOIN business_clients bc ON me.business_client_id=bc.id WHERE me.id=? AND me.client_id=? AND me.is_active=1",[$id,$clientId]);
    if(!$menu)return null;
    $menu['composicion']=Database::all("SELECT mc.*,ft.name as ficha_name,ft.cost_per_portion,ft.pvp,ft.ratio_cost_income,p.name as partida_name FROM menu_composicion mc JOIN fichas_tecnicas ft ON mc.ficha_id=ft.id LEFT JOIN partidas p ON ft.partida_id=p.id WHERE mc.menu_id=? ORDER BY mc.sort_order,p.name,ft.name",[$id]);
    $menu['copa']=Database::get('SELECT * FROM menu_copa_bienvenida WHERE menu_id=? LIMIT 1',[$id]);
    return $menu;
}

if($method==='GET'){
    $menu=getMenu($id,$clientId,$isSA);
    if(!$menu)Response::notFound('Menú no encontrado');
    $userRole=$user['role']??'';$userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;
    if($userRole==='staff')Response::forbidden('El rol staff no tiene acceso al módulo de menús');
    if($userRole==='chef'&&$userRestId>0&&(int)($menu['restaurant_id']??0)!==$userRestId)Response::notFound('Menú no encontrado');
    Response::success(['menu'=>$menu]);
}
if($method==='PUT'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $menu=$isSA?Database::get('SELECT * FROM menus_eventos WHERE id=? AND is_active=1',[$id]):Database::get('SELECT * FROM menus_eventos WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$menu)Response::notFound('Menú no encontrado');
    $body=getBody();
    Database::run("UPDATE menus_eventos SET restaurant_id=?,business_client_id=?,nombre_evento=?,fecha_evento=?,n_personas=?,lugar_evento=?,es_catering=?,coste_ingreso_comida=?,coste_ingreso_bebida=?,asignacion_bebidas=?,iva_alimentacion=?,iva_bebidas=?,descuento=?,datos_adicionales=?,updated_at=NOW() WHERE id=?",
        [!empty($body['restaurantId'])?(int)$body['restaurantId']:$menu['restaurant_id'],
         !empty($body['businessClientId'])?(int)$body['businessClientId']:$menu['business_client_id'],
         sanitize($body['nombreEvento']??$menu['nombre_evento']),
         !empty($body['fechaEvento'])?$body['fechaEvento']:$menu['fecha_evento'],
         (int)($body['nPersonas']??$menu['n_personas']),
         sanitize($body['lugarEvento']??$menu['lugar_evento']??''),
         isset($body['esCatering'])?(int)$body['esCatering']:(int)$menu['es_catering'],
         (float)($body['costeIngresoComida']??$menu['coste_ingreso_comida']),
         (float)($body['costeIngresoBebida']??$menu['coste_ingreso_bebida']),
         (float)($body['asignacionBebidas']??$menu['asignacion_bebidas']),
         (float)($body['ivaAlimentacion']??$menu['iva_alimentacion']),
         (float)($body['ivaBebidas']??$menu['iva_bebidas']),
         (float)($body['descuento']??$menu['descuento']),
         sanitize($body['datosAdicionales']??$menu['datos_adicionales']??''),
         $id]);
    logActivity($user['id'],$clientId,'update_menu','menu',$id);
    Response::success([],'Menú actualizado correctamente');
}
if($method==='DELETE'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $menu=$isSA?Database::get('SELECT * FROM menus_eventos WHERE id=? AND is_active=1',[$id]):Database::get('SELECT * FROM menus_eventos WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$menu)Response::notFound('Menú no encontrado');
    Database::run('UPDATE menus_eventos SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
    Response::success([],'Menú eliminado correctamente');
}
Response::error('Metodo no permitido',405);
