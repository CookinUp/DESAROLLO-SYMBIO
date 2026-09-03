<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$restaurants=$isSA?Database::all('SELECT id,name FROM restaurants WHERE is_active=1 ORDER BY name',[]):Database::all('SELECT id,name FROM restaurants WHERE client_id=? AND is_active=1 ORDER BY name',[$clientId]);
$business_clients=$isSA?Database::all('SELECT id,name FROM business_clients WHERE is_active=1 ORDER BY name',[]):Database::all('SELECT id,name FROM business_clients WHERE client_id=? AND is_active=1 ORDER BY name',[$clientId]);
$posiciones=Database::all('SELECT id,name FROM staff_posiciones ORDER BY sort_order',[]);
$seasons=['TODO EL AÑO','PRIMAVERA','VERANO','OTOÑO','INVIERNO','PRIMAVERA-VERANO','OTOÑO-INVIERNO'];
Response::success(['restaurants'=>$restaurants,'business_clients'=>$business_clients,'posiciones'=>$posiciones,'seasons'=>$seasons]);
