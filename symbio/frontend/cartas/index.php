<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
if($method==='GET'){
    $search=getParam('search','');$page=max(1,(int)getParam('page',1));$limit=min(50,max(1,(int)getParam('limit',20)));$offset=($page-1)*$limit;
    $showInactive=($_GET['showInactive']??'0')==='1';
    if($isSA){
        $where=$showInactive?'WHERE 1=1':'WHERE c.is_active=1';
        $params=[];
    }else{
        $where=$showInactive?'WHERE c.client_id=?':'WHERE c.client_id=? AND c.is_active=1';
        $params=[$clientId];
    }
    // Chef y Staff: solo cartas de su restaurante
    $userRole=$user['role']??'';$userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;
    if($userRole==='staff')Response::forbidden('El rol staff no tiene acceso al módulo de cartas');
    if($userRole==='chef'&&$userRestId>0){$where.=' AND c.restaurant_id=?';$params[]=$userRestId;}
    if($search){$where.=' AND c.name LIKE ?';$params[]="%$search%";}
    $filterRestId=(int)getParam('restaurant_id',0);
    if($filterRestId){$where.=' AND c.restaurant_id=?';$params[]=$filterRestId;}
    // Filtro por en_vigor (para KPI dashboard)
    $filterEnVigor=getParam('en_vigor','');
    if($filterEnVigor!==''){$where.=' AND c.en_vigor=?';$params[]=(int)$filterEnVigor;}
    $cartas=Database::all("SELECT c.*,r.name as restaurant_name,bc.name as business_client_name,(SELECT COUNT(*) FROM carta_fichas cf WHERE cf.carta_id=c.id) as ficha_count,(SELECT MAX(cr.fecha_revision) FROM carta_revisiones cr WHERE cr.carta_id=c.id) as ultima_revision FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id LEFT JOIN business_clients bc ON c.business_client_id=bc.id $where ORDER BY c.created_at DESC LIMIT $limit OFFSET $offset",$params);
    $total=Database::get("SELECT COUNT(*) as cnt FROM cartas c $where",$params);
    Response::success(['cartas'=>$cartas,'total'=>(int)$total['cnt'],'page'=>$page,'limit'=>$limit]);
}
if($method==='POST'){
    if(!in_array($user['role'],['admin','chef_ejecutivo','management','chef']))Response::forbidden('Sin permisos');Auth::blockIfReadOnly();
    $body=getBody();$name=sanitize($body['name']??'');if(!$name)Response::error('El nombre de la carta es requerido',400);
    Database::run("INSERT INTO cartas (client_id,restaurant_id,business_client_id,chef_ejecutivo_id,chef_id,name,season,year,objetivo_food_cost,precio_medio_comida,precio_medio_plato,ticket_medio_pax,cubiertos_previstos_dia,nivel_complejidad,notes,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",[$clientId,!empty($body['restaurantId'])?(int)$body['restaurantId']:null,!empty($body['businessClientId'])?(int)$body['businessClientId']:null,!empty($body['chefEjecutivoId'])?(int)$body['chefEjecutivoId']:null,!empty($body['chefId'])?(int)$body['chefId']:null,$name,sanitize($body['season']??''),!empty($body['year'])?(int)$body['year']:null,$body['objetivoFoodCost']??0,$body['precioMedioComida']??0,$body['precioMedioPlato']??0,$body['ticketMedioPax']??0,$body['cubiertosPrevistosDia']??0,$body['nivelComplejidad']??1,sanitize($body['notes']??''),$user['email']]);
    $newId=(int)Database::lastInsertId();
    logActivity($user['id'],$clientId,'create_carta','carta',$newId);
    Response::success(['id'=>$newId],'Carta creada correctamente',201);
}
Response::error('Metodo no permitido',405);
