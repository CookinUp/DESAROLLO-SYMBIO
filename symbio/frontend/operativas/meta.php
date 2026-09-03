<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;
$restaurantId=(int)getParam('restaurant_id',$userRestId);

$restaurants=$isSA?Database::all('SELECT id,name FROM restaurants WHERE is_active=1 ORDER BY name',[]):Database::all('SELECT id,name FROM restaurants WHERE client_id=? AND is_active=1 ORDER BY name',[$clientId]);
$cartas=$restaurantId?Database::all('SELECT id,name,season,year FROM cartas WHERE client_id=? AND restaurant_id=? AND is_active=1 ORDER BY created_at DESC',[$clientId,$restaurantId]):[];
$limpiezas=Database::all('SELECT * FROM operativa_limpiezas_cat WHERE client_id=? AND is_active=1 ORDER BY sort_order,nombre',[$clientId]);
$users=$restaurantId?Database::all('SELECT id,first_name,last_name,role FROM users WHERE client_id=? AND (restaurant_id=? OR role=\'admin\') AND is_active=1 ORDER BY first_name',[$clientId,$restaurantId]):[];
Response::success(['restaurants'=>$restaurants,'cartas'=>$cartas,'limpiezas'=>$limpiezas,'users'=>$users]);
