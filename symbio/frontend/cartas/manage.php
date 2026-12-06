<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de carta requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';

function getCarta(int $id, int $clientId, bool $isSA): ?array {
    $carta=$isSA?Database::get("SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.phone as restaurant_phone,r.website as restaurant_website,r.es_temporada as restaurant_es_temporada,r.fecha_apertura_temporada as restaurant_fecha_apertura,r.fecha_cierre_temporada as restaurant_fecha_cierre,bc.name as business_client_name,bc.logo_url as business_client_logo FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id LEFT JOIN business_clients bc ON c.business_client_id=bc.id WHERE c.id=? AND c.is_active=1",[$id]):Database::get("SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.phone as restaurant_phone,r.website as restaurant_website,r.es_temporada as restaurant_es_temporada,r.fecha_apertura_temporada as restaurant_fecha_apertura,r.fecha_cierre_temporada as restaurant_fecha_cierre,bc.name as business_client_name,bc.logo_url as business_client_logo FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id LEFT JOIN business_clients bc ON c.business_client_id=bc.id WHERE c.id=? AND c.client_id=? AND c.is_active=1",[$id,$clientId]);
    if(!$carta)return null;
    // Chef y Staff: solo pueden ver cartas de su restaurante
    global $user;
    $userRole=$user['role']??'';$userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;
    if(in_array($userRole,['chef','staff'])&&$userRestId>0&&(int)($carta['restaurant_id']??0)!==$userRestId)return null;
    $carta['fichas']=Database::all("SELECT cf.*,ft.name as ficha_name,ft.partida_id,ft.portions,ft.total_cost,ft.cost_per_portion,ft.pvp,ft.pvp_with_vat,ft.pvp_deseado,ft.ratio_cost_income,ft.is_vegan,ft.photo_url,ft.complexity_points,p.name as partida_name,cs.nombre as seccion_name,cs.sort_order as seccion_order FROM carta_fichas cf JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id LEFT JOIN partidas p ON ft.partida_id=p.id LEFT JOIN carta_secciones cs ON cf.seccion_id=cs.id WHERE cf.carta_id=? AND cf.is_active=1 ORDER BY COALESCE(cs.sort_order,9999),cs.nombre,cf.sort_order,ft.name",[$id]);
    $carta['secciones']=Database::all('SELECT * FROM carta_secciones WHERE carta_id=? ORDER BY sort_order,id',[$id]);
    $revs=Database::all("SELECT * FROM carta_revisiones WHERE carta_id=? ORDER BY fecha_revision DESC",[$id]);
    foreach($revs as &$rev){
        $rev['platos']=Database::all("SELECT * FROM carta_revision_platos WHERE revision_id=? ORDER BY uds_vendidas DESC",[$rev['id']]);
    }
    $carta['revisiones']=$revs;
    $carta['staff']=Database::all("SELECT cs.*,sp.name as posicion_name FROM carta_staff cs LEFT JOIN staff_posiciones sp ON cs.posicion_id=sp.id WHERE cs.carta_id=? ORDER BY sp.sort_order",[$id]);
    // Estructura de staff con total de personas
    $staffEst=Database::get("SELECT e.id, COALESCE(SUM(d.cantidad),0) as staff_total FROM carta_staff_estructura e LEFT JOIN carta_staff_detalle d ON d.estructura_id=e.id WHERE e.carta_id=? GROUP BY e.id ORDER BY e.id DESC LIMIT 1",[$id]);
    $carta['staffEstructura']=$staffEst?:['staff_total'=>0];
    return $carta;
}

if($method==='GET'){
    $carta=getCarta($id,$clientId,$isSA);
    if(!$carta)Response::notFound('Carta no encontrada');
    // Staff: sin acceso | Chef: solo su restaurante
    $userRole=$user['role']??'';$userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;
    if($userRole==='staff')Response::forbidden('El rol staff no tiene acceso al módulo de cartas');
    if($userRole==='chef'&&$userRestId>0&&(int)($carta['restaurant_id']??0)!==$userRestId)Response::notFound('Carta no encontrada');
    Response::success(['carta'=>$carta]);
}
if($method==='PUT'){
    Auth::requireActiveLicense($user);if(!in_array($user['role'],['admin','chef_ejecutivo','management','chef']))Response::forbidden('Sin permisos');Auth::blockIfReadOnly();
    $carta=$isSA?Database::get('SELECT * FROM cartas WHERE id=?',[$id]):Database::get('SELECT * FROM cartas WHERE id=? AND client_id=?',[$id,$clientId]);
    if(!$carta)Response::notFound('Carta no encontrada');
    $body=getBody();
    // Toggle activa/inactiva
    if(isset($body['isActive'])){
        $nuevoEstado=$body['isActive']?1:0;
        Database::run('UPDATE cartas SET is_active=?,updated_at=NOW() WHERE id=?',[$nuevoEstado,$id]);
        Response::success(['id'=>$id,'is_active'=>$nuevoEstado],'Estado actualizado');
    }
    if(isset($body['enVigor'])){
        $nuevoEstado=$body['enVigor']?1:0;
        Database::run('UPDATE cartas SET en_vigor=?,updated_at=NOW() WHERE id=?',[$nuevoEstado,$id]);
        logActivity($user['id'],$clientId,$nuevoEstado?'activate_carta':'deactivate_carta','carta',$id);
        Response::success([],($nuevoEstado?'Carta activada':'Carta desactivada').' correctamente');
    }
    $enVigorVal=isset($body['enVigor'])?($body['enVigor']?1:0):($carta['en_vigor']??1);
    Database::run("UPDATE cartas SET restaurant_id=?,business_client_id=?,chef_ejecutivo_id=?,chef_id=?,name=?,season=?,year=?,objetivo_food_cost=?,precio_medio_comida=?,precio_medio_plato=?,ticket_medio_pax=?,cubiertos_previstos_dia=?,ratio_staff_objetivo=?,nivel_complejidad=?,notes=?,en_vigor=?,updated_at=NOW() WHERE id=?",
        [!empty($body['restaurantId'])?(int)$body['restaurantId']:null,
         !empty($body['businessClientId'])?(int)$body['businessClientId']:null,
         !empty($body['chefEjecutivoId'])?(int)$body['chefEjecutivoId']:null,
         !empty($body['chefId'])?(int)$body['chefId']:null,
         (string)($body['name']??$carta['name']??''),
         (string)($body['season']??$carta['season']??''),
         !empty($body['year'])?(int)$body['year']:$carta['year'],
         $body['objetivoFoodCost']??$carta['objetivo_food_cost'],
         $body['precioMedioComida']??$carta['precio_medio_comida'],
         $body['precioMedioPlato']??$carta['precio_medio_plato'],
         $body['ticketMedioPax']??$carta['ticket_medio_pax'],
         $body['cubiertosPrevistosDia']??$carta['cubiertos_previstos_dia'],
         $body['ratioStaffObjetivo']??$carta['ratio_staff_objetivo']??35,
         $body['nivelComplejidad']??$carta['nivel_complejidad'],
         (string)($body['notes']??$carta['notes']??''),
         $enVigorVal,
         $id]);
    logActivity($user['id'],$clientId,'update_carta','carta',$id);
    Response::success([],'Carta actualizada correctamente');
}
if($method==='DELETE'){
    Auth::requireActiveLicense($user);if(!in_array($user['role'],['admin','chef_ejecutivo','management','chef']))Response::forbidden('Sin permisos');Auth::blockIfReadOnly();
    $carta=$isSA?Database::get('SELECT * FROM cartas WHERE id=?',[$id]):Database::get('SELECT * FROM cartas WHERE id=? AND client_id=?',[$id,$clientId]);
    if(!$carta)Response::notFound('Carta no encontrada');
    // Borrado físico para optimizar BD
    Database::run('DELETE FROM cartas WHERE id=?',[$id]);
    Response::success([],'Carta eliminada correctamente');
}
Response::error('Metodo no permitido',405);
