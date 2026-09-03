<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
if($method==='POST'){
    $user=Auth::authenticate();Auth::requireActiveLicense($user);
    $body=getBody();
    $endpoint=sanitize($body['endpoint']??'');
    $p256dh=sanitize($body['p256dh']??'');
    $auth=sanitize($body['auth']??'');
    if(!$endpoint||!$p256dh||!$auth)Response::error('Datos de suscripción incompletos',400);
    $clientId=(int)($user['clientId']??0);
    $restaurantId=!empty($user['restaurantId'])?(int)$user['restaurantId']:null;
    $ua=sanitize($_SERVER['HTTP_USER_AGENT']??'');
    // Upsert: actualizar si ya existe el endpoint
    $existing=Database::get('SELECT id FROM push_subscriptions WHERE endpoint=?',[$endpoint]);
    if($existing){
        Database::run('UPDATE push_subscriptions SET user_id=?,client_id=?,restaurant_id=?,p256dh=?,auth=?,user_agent=?,updated_at=NOW() WHERE id=?',
            [$user['id'],$clientId,$restaurantId,$p256dh,$auth,$ua,$existing['id']]);
    }else{
        Database::run('INSERT INTO push_subscriptions (user_id,client_id,restaurant_id,endpoint,p256dh,auth,user_agent) VALUES (?,?,?,?,?,?,?)',
            [$user['id'],$clientId,$restaurantId,$endpoint,$p256dh,$auth,$ua]);
    }
    Response::success([],'Suscripción registrada');
}
if($method==='DELETE'){
    $user=Auth::authenticate();
    $body=getBody();
    $endpoint=sanitize($body['endpoint']??'');
    if($endpoint)Database::run('DELETE FROM push_subscriptions WHERE endpoint=? AND user_id=?',[$endpoint,$user['id']]);
    Response::success([],'Suscripción eliminada');
}
Response::error('Metodo no permitido',405);
