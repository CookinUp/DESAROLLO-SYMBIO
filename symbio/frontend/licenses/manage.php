<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::requireSuperAdmin();
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de licencia requerido',400);
$license=Database::get('SELECT * FROM licenses WHERE id=?',[$id]);if(!$license)Response::notFound('Licencia no encontrada');
if($method==='PUT'){
    $body=getBody();$planCode=sanitize($body['planCode']??'');$status=sanitize($body['status']??'');$billingCycle=in_array($body['billingCycle']??'monthly',['monthly','yearly'])?$body['billingCycle']:'monthly';$notes=sanitize($body['notes']??'');$demoEndsAt=sanitize($body['demoEndsAt']??'');$currentPeriodEnd=sanitize($body['currentPeriodEnd']??'');
    if($planCode){$plan=Database::get('SELECT id FROM plans WHERE code=?',[$planCode]);if(!$plan)Response::error('Plan no valido',400);Database::run('UPDATE licenses SET plan_id=? WHERE id=?',[$plan['id'],$id]);}
    $allowedStatuses=['demo','active','grace_period','suspended','pending_verification','cancelled','expired'];
    if($status&&in_array($status,$allowedStatuses)){if($status==='suspended')Database::run('UPDATE sessions SET is_revoked=1 WHERE user_id IN (SELECT id FROM users WHERE client_id=?)',[$license['client_id']]);if($status==='active')Database::run("UPDATE licenses SET status=?,billing_cycle=?,notes=?,activated_at=COALESCE(activated_at,NOW()),updated_at=NOW() WHERE id=?",[$status,$billingCycle,$notes?:null,$id]);else Database::run("UPDATE licenses SET status=?,billing_cycle=?,notes=?,updated_at=NOW() WHERE id=?",[$status,$billingCycle,$notes?:null,$id]);}else{Database::run("UPDATE licenses SET billing_cycle=?,notes=?,updated_at=NOW() WHERE id=?",[$billingCycle,$notes?:null,$id]);}
    if($demoEndsAt)Database::run('UPDATE licenses SET demo_ends_at=? WHERE id=?',[$demoEndsAt,$id]);
    // Si isPerpetual=true o currentPeriodEnd vacío, poner NULL; si tiene valor, actualizar
    $isPerpetual=!empty($body['isPerpetual'])&&$body['isPerpetual']!=='false';
    if($isPerpetual){Database::run('UPDATE licenses SET current_period_end=NULL WHERE id=?',[$id]);}elseif($currentPeriodEnd){Database::run('UPDATE licenses SET current_period_end=? WHERE id=?',[$currentPeriodEnd,$id]);}
    // Límite de restaurantes (para plan premium escalonado)
    if(isset($body['maxRestaurants'])&&$body['maxRestaurants']!==''){$maxR=(int)$body['maxRestaurants'];if($maxR===0)$maxR=1; // 0 no válido, mínimo 1. -1 = ilimitadoDatabase::run('UPDATE licenses SET max_restaurants=? WHERE id=?',[$maxR,$id]);}
    if(isset($body['modConsultoria'])){Database::run('UPDATE licenses SET mod_consultoria=? WHERE id=?',[(int)$body['modConsultoria'],$id]);}
    if(isset($body['precioConsultoria'])){Database::run('UPDATE licenses SET precio_consultoria=? WHERE id=?',[(float)$body['precioConsultoria'],$id]);}
    if(isset($body['modAppccRegistros'])){try{Database::run('UPDATE licenses SET mod_appcc_registros=? WHERE id=?',[(int)$body['modAppccRegistros'],$id]);}catch(Exception $e){error_log('[APPCC] mod_appcc_registros column missing: '.$e->getMessage());}}
    if(isset($body['precioAppccRegistros'])){try{Database::run('UPDATE licenses SET precio_appcc_registros=? WHERE id=?',[(float)$body['precioAppccRegistros'],$id]);}catch(Exception $e){}}
    if(isset($body['priceMonthly'])){Database::run('UPDATE licenses SET price_monthly=? WHERE id=?',[(float)$body['priceMonthly'],$id]);}
    if(isset($body['priceYearly'])){Database::run('UPDATE licenses SET price_yearly=? WHERE id=?',[(float)$body['priceYearly'],$id]);}
    logActivity($user['id'],null,'update_license','license',$id);Response::success([],'Licencia actualizada correctamente');
}
Response::error('Metodo no permitido',405);
