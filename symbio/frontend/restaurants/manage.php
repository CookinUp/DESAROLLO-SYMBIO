<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de restaurante requerido',400);$clientId=(int)$user['clientId'];

if($method==='GET'){
    $restaurant=Database::get("SELECT r.*,bc.name as business_client_name FROM restaurants r LEFT JOIN business_clients bc ON r.business_client_id=bc.id WHERE r.id=? AND r.client_id=? AND r.is_active=1",[$id,$clientId]);
    if(!$restaurant)Response::notFound('Restaurante no encontrado');
    $spaces=Database::all("SELECT rs.*,st.name as space_type_name FROM restaurant_spaces rs LEFT JOIN space_types st ON rs.space_type_id=st.id WHERE rs.restaurant_id=? ORDER BY st.sort_order",[$id]);
    Response::success(['restaurant'=>$restaurant,'spaces'=>$spaces]);
}

if($method==='PUT'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $restaurant=Database::get('SELECT * FROM restaurants WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$restaurant)Response::notFound('Restaurante no encontrado');
    $body=getBody();
    Database::run("UPDATE restaurants SET business_client_id=?,name=?,company_name=?,address=?,postal_code=?,city=?,province=?,country=?,phone=?,email=?,website=?,contact_name=?,contact_phone=?,contact_role=?,description=?,sala_m2=?,cocina_m2=?,terraza_m2=?,otros_m2=?,m2_total=?,m2_per_diner=?,capacity_diners=?,m2_per_chef=?,capacity_chefs=?,es_temporada=?,fecha_apertura_temporada=?,fecha_cierre_temporada=?,updated_at=NOW() WHERE id=?",[!empty($body['businessClientId'])?(int)$body['businessClientId']:null,(string)($body['name']??$restaurant['name']??''),(string)($body['companyName']??$restaurant['company_name']??''),(string)($body['address']??$restaurant['address']??''),(string)($body['postalCode']??$restaurant['postal_code']??''),(string)($body['city']??$restaurant['city']??''),(string)($body['province']??$restaurant['province']??''),(string)($body['country']??$restaurant['country']??'España'),(string)($body['phone']??$restaurant['phone']??''),(string)($body['email']??$restaurant['email']??''),(string)($body['website']??$restaurant['website']??''),(string)($body['contactName']??$restaurant['contact_name']??''),(string)($body['contactPhone']??$restaurant['contact_phone']??''),(string)($body['contactRole']??$restaurant['contact_role']??''),(string)($body['description']??$restaurant['description']??''),!empty($body['salaMq'])?$body['salaMq']:$restaurant['sala_m2'],!empty($body['cocinaMq'])?$body['cocinaMq']:$restaurant['cocina_m2'],!empty($body['terrazaMq'])?$body['terrazaMq']:$restaurant['terraza_m2'],!empty($body['otrosMq'])?$body['otrosMq']:$restaurant['otros_m2'],!empty($body['totalMq'])?$body['totalMq']:$restaurant['m2_total'],!empty($body['m2PerDiner'])?$body['m2PerDiner']:$restaurant['m2_per_diner'],!empty($body['capacityDiners'])?$body['capacityDiners']:$restaurant['capacity_diners'],!empty($body['m2PerChef'])?$body['m2PerChef']:$restaurant['m2_per_chef'],!empty($body['capacityChefs'])?$body['capacityChefs']:$restaurant['capacity_chefs'],isset($body['esTemporada'])?(int)$body['esTemporada']:(int)$restaurant['es_temporada'],!empty($body['fechaAperturaTemporada'])?$body['fechaAperturaTemporada']:$restaurant['fecha_apertura_temporada'],!empty($body['fechaCierreTemporada'])?$body['fechaCierreTemporada']:$restaurant['fecha_cierre_temporada'],$id]);
    // Actualizar espacios si se envían
    if(isset($body['spaces'])&&is_array($body['spaces'])){
        Database::run('DELETE FROM restaurant_spaces WHERE restaurant_id=?',[$id]);
        foreach($body['spaces'] as $i=>$sp){
            if(!empty($sp['spaceTypeId']))Database::run("INSERT INTO restaurant_spaces (restaurant_id,space_type_id,name,m2,assignable) VALUES (?,?,?,?,?)",[$id,(int)$sp['spaceTypeId'],sanitize($sp['name']??''),!empty($sp['m2'])?(float)$sp['m2']:0,!empty($sp['assignable'])?1:0]);
        }
    }
    logActivity($user['id'],$clientId,'update_restaurant','restaurant',$id);
    Response::success([],'Restaurante actualizado correctamente');
}

if($method==='DELETE'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $restaurant=Database::get('SELECT * FROM restaurants WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$restaurant)Response::notFound('Restaurante no encontrado');
    Database::run('UPDATE restaurants SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
    logActivity($user['id'],$clientId,'delete_restaurant','restaurant',$id);
    Response::success([],'Restaurante eliminado correctamente');
}
Response::error('Metodo no permitido',405);
