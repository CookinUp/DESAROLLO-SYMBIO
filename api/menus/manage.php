<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de menú requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';

function getMenu(int $id, int $clientId, bool $isSA): ?array {
    $menu=$isSA?Database::get("SELECT me.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.phone as restaurant_phone,bc.name as client_name,bc.logo_url as client_logo,bc.nif as client_nif,bc.address as client_address,bc.city as client_city,bc.postal_code as client_postal,bc.country as client_country,bc.phone as client_phone,bc.email as client_email,bc.website as client_website FROM menus_eventos me LEFT JOIN restaurants r ON me.restaurant_id=r.id LEFT JOIN business_clients bc ON me.business_client_id=bc.id WHERE me.id=? AND me.is_active=1",[$id]):Database::get("SELECT me.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.phone as restaurant_phone,bc.name as client_name,bc.logo_url as client_logo,bc.nif as client_nif,bc.address as client_address,bc.city as client_city,bc.postal_code as client_postal,bc.country as client_country,bc.phone as client_phone,bc.email as client_email,bc.website as client_website FROM menus_eventos me LEFT JOIN restaurants r ON me.restaurant_id=r.id LEFT JOIN business_clients bc ON me.business_client_id=bc.id WHERE me.id=? AND me.client_id=? AND me.is_active=1",[$id,$clientId]);
    if(!$menu)return null;
    // Recalcular costes automáticamente desde fichas_tecnicas
    $composicion=Database::all("SELECT mc.*,COALESCE(mc.pase,'principales') as pase,COALESCE(mc.es_compartir,0) as es_compartir,COALESCE(mc.n_platos,1) as n_platos,ft.name as ficha_name,ft.cost_per_portion,ft.pvp,ft.ratio_cost_income,p.name as partida_name FROM menu_composicion mc JOIN fichas_tecnicas ft ON mc.ficha_id=ft.id LEFT JOIN partidas p ON ft.partida_id=p.id WHERE mc.menu_id=? ORDER BY mc.sort_order,p.name,ft.name",[$id]);
    foreach($composicion as &$item){
        $costePaxActual=(float)($item['cost_per_portion']??0);
        $nPax=(int)($item['n_pax']??1);
        $costeActual=round($costePaxActual*$nPax,4);
        if(abs($costeActual-(float)($item['coste']??0))>0.001){
            try{Database::run('UPDATE menu_composicion SET coste_pax=?,coste=? WHERE id=?',[$costePaxActual,$costeActual,$item['id']]);}catch(Exception $e){}
            $item['coste_pax']=$costePaxActual;
            $item['coste']=$costeActual;
        }
    }
    unset($item);
    $menu['composicion']=$composicion;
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
    Database::run("UPDATE menus_eventos SET restaurant_id=?,business_client_id=?,nombre_evento=?,fecha_evento=?,n_personas=?,lugar_evento=?,es_catering=?,coste_ingreso_comida=?,coste_ingreso_bebida=?,asignacion_bebidas=?,iva_alimentacion=?,iva_bebidas=?,descuento=?,pvp_recomendado=?,datos_adicionales=?,alergias_restricciones=?,cliente_nombre=?,cliente_cif=?,cliente_telefono=?,cliente_email=?,cliente_direccion=?,estado=?,estado_evento=?,estado_presupuesto=?,updated_at=NOW() WHERE id=?",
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
         (float)($body['pvpRecomendado']??$menu['pvp_recomendado']??0),
         sanitize($body['datosAdicionales']??$menu['datos_adicionales']??''),
         sanitize($body['alergias_restricciones']??$menu['alergias_restricciones']??''),
         sanitize($body['clienteNombre']??$menu['cliente_nombre']??''),
         sanitize($body['clienteCif']??$menu['cliente_cif']??''),
         sanitize($body['clienteTelefono']??$menu['cliente_telefono']??''),
         sanitize($body['clienteEmail']??$menu['cliente_email']??''),
         sanitize($body['clienteDireccion']??$menu['cliente_direccion']??''),
         in_array($body['estadoEvento']??'',['activo','finalizado','cancelado'])?$body['estadoEvento']:($menu['estado_evento']??$menu['estado']??'activo'),
         in_array($body['estadoEvento']??'',['activo','finalizado','cancelado'])?$body['estadoEvento']:($menu['estado_evento']??$menu['estado']??'activo'),
         in_array($body['estadoPresupuesto']??'',['borrador','enviado','aceptado','rechazado'])?$body['estadoPresupuesto']:($menu['estado_presupuesto']??'borrador'),
         $id]);
    // Calcular y guardar pvp_recomendado
    try {
        $menuUpd=Database::get('SELECT me.*,(SELECT SUM(mc.coste_pax) FROM menu_composicion mc WHERE mc.menu_id=me.id) as coste_comida_menu,(SELECT coste_aperitivo+coste_bebida FROM menu_copa_bienvenida WHERE menu_id=me.id LIMIT 1) as coste_copa FROM menus_eventos me WHERE me.id=?',[$id]);
        if($menuUpd){
            $costeComida=(float)($menuUpd['coste_comida_menu']??0)+(float)($menuUpd['coste_copa']??0);
            $pctComida=(float)($menuUpd['coste_ingreso_comida']??21);
            $asignBebidas=(float)($menuUpd['asignacion_bebidas']??0);
            $pctBebida=(float)($menuUpd['coste_ingreso_bebida']??50);
            $ivaComida=(float)($menuUpd['iva_alimentacion']??10);
            $ivaBebida=(float)($menuUpd['iva_bebidas']??21);
            $descuento=(float)($menuUpd['descuento']??0);
            $precioComida=$pctComida>0?$costeComida/($pctComida/100):0;
            $precioBebida=$pctBebida>0?$asignBebidas/($pctBebida/100):0;
            $pvpComida=$precioComida*(1+$ivaComida/100);
            $pvpBebida=$precioBebida*(1+$ivaBebida/100);
            $pvpTotal=($pvpComida+$pvpBebida)*(1-$descuento/100);
            Database::run('UPDATE menus_eventos SET pvp_recomendado=? WHERE id=?',[round($pvpTotal,2),$id]);
        }
    } catch(Exception $e){}
    logActivity($user['id'],$clientId,'update_menu','menu',$id);
    Response::success([],'Menú actualizado correctamente');
}
if($method==='DELETE'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $menu=$isSA?Database::get('SELECT * FROM menus_eventos WHERE id=? AND is_active=1',[$id]):Database::get('SELECT * FROM menus_eventos WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$menu)Response::notFound('Menú no encontrado');
    // Borrado físico para optimizar BD
    Database::run('DELETE FROM menus_eventos WHERE id=?',[$id]);
    Response::success([],'Menú eliminado correctamente');
}
Response::error('Metodo no permitido',405);
