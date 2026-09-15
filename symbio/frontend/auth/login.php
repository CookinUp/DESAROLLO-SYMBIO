<?php
require_once __DIR__.'/../config/bootstrap.php';
RateLimit::checkLogin();
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
RateLimit::check('login',10,15);
$body=getBody();$email=strtolower(trim($body['email']??''));$password=$body['password']??'';$deviceFingerprint=trim($body['deviceFingerprint']??'');
// Soporte para username sin @ (chef/staff)
if($email&&strpos($email,'@')===false)$email=$email.'@local';
if(!$email||!$password)Response::error('Email y contrasena son requeridos',400);
$user=Database::get('SELECT * FROM users WHERE email=?',[$email]);
if(!$user)Response::error('Email o contrasena incorrectos',401);
if($user['locked_until']&&strtotime($user['locked_until'])>time()){$m=ceil((strtotime($user['locked_until'])-time())/60);Response::error("Cuenta bloqueada. Intentalo en $m minutos.",423);}
if(!$user['email_verified'])Response::error('Debes verificar tu email antes de iniciar sesion.',403,'EMAIL_NOT_VERIFIED');
if(!$user['is_active'])Response::error('Cuenta desactivada. Contacta con soporte.',403);
if(!password_verify($password,$user['password_hash'])){$attempts=$user['failed_attempts']+1;$lockedUntil=$attempts>=MAX_LOGIN_ATTEMPTS?futureDate(minutes:LOCK_TIME_MINUTES):null;Database::run("UPDATE users SET failed_attempts=?,locked_until=?,updated_at=NOW() WHERE id=?",[$attempts,$lockedUntil,$user['id']]);Response::error('Email o contrasena incorrectos',401);}
if($user['role']!=='superadmin'){$license=Database::get("SELECT * FROM licenses WHERE client_id=? AND status NOT IN ('cancelled','expired') ORDER BY created_at DESC LIMIT 1",[$user['client_id']]);if(!$license||$license['status']==='suspended')Response::error('Tu licencia esta suspendida o ha expirado.',403,'LICENSE_SUSPENDED');}
$userWithLicense=getUserWithLicense($user['id']);if(!$userWithLicense)$userWithLicense=$user;
$deviceId=null;
if($user['role']!=='superadmin'&&$deviceFingerprint){$existingDevice=Database::get('SELECT * FROM devices WHERE user_id=? AND fingerprint=?',[$user['id'],$deviceFingerprint]);if($existingDevice){Database::run("UPDATE devices SET last_seen_at=NOW(),ip_address=? WHERE id=?",[getClientIp(),$existingDevice['id']]);$deviceId=$existingDevice['id'];}else{$deviceCount=Database::get('SELECT COUNT(*) as cnt FROM devices WHERE user_id=? AND is_trusted=1',[$user['id']]);// rafa.dasilva@cookinup.es no tiene límite de dispositivos
$isUnlimitedUser=($user['id']==2||$user['email']==='rafa.dasilva@cookinup.es');
if(!$isUnlimitedUser&&$deviceCount['cnt']>=MAX_DEVICES_PER_USER){$devices=Database::all('SELECT id,device_name,device_type,last_seen_at FROM devices WHERE user_id=? AND is_trusted=1',[$user['id']]);Response::json(['error'=>'Has alcanzado el limite de '.MAX_DEVICES_PER_USER.' dispositivos.','code'=>'DEVICE_LIMIT_REACHED','devices'=>$devices],403);}$deviceInfo=getDeviceInfo();$deviceUuid=generateUuid();Database::run("INSERT INTO devices (uuid,user_id,device_name,device_type,fingerprint,user_agent,ip_address,is_trusted) VALUES (?,?,?,?,?,?,?,1)",[$deviceUuid,$user['id'],$deviceInfo['deviceName'],$deviceInfo['deviceType'],$deviceFingerprint,$_SERVER['HTTP_USER_AGENT']??'',getClientIp()]);$deviceId=(int)Database::lastInsertId();}}
$accessToken=JWT::generateAccessToken($userWithLicense);$refreshToken=JWT::generateRefreshToken($user);$refreshExpires=futureDate(days:30);$sessionUuid=generateUuid();
Database::run("INSERT INTO sessions (uuid,user_id,device_id,refresh_token,expires_at,ip_address) VALUES (?,?,?,?,?,?)",[$sessionUuid,$user['id'],$deviceId,$refreshToken,$refreshExpires,getClientIp()]);
Database::run("UPDATE users SET failed_attempts=0,locked_until=NULL,last_login_at=NOW(),updated_at=NOW() WHERE id=?",[$user['id']]);
logActivity($user['id'],$user['client_id'],'login','session');
Response::success(['accessToken'=>$accessToken,'refreshToken'=>$refreshToken,'user'=>['id'=>$user['id'],'uuid'=>$user['uuid']??'','firstName'=>$user['first_name'],'lastName'=>$user['last_name'],'email'=>$user['email'],'role'=>$user['role'],'clientId'=>$user['client_id'],'restaurantId'=>$user['restaurant_id']??null,'avatarUrl'=>$user['avatar_url']??null,'license_status'=>$userWithLicense['license_status']??null,'plan_name'=>$userWithLicense['plan_name']??null,'plan_code'=>$userWithLicense['plan_code']??null,'mod_products'=>(int)($userWithLicense['mod_products']??0),'mod_suppliers'=>(int)($userWithLicense['mod_suppliers']??0),'mod_recipes'=>(int)($userWithLicense['mod_recipes']??0),'mod_menus_carta'=>(int)($userWithLicense['mod_menus_carta']??0),'mod_events'=>(int)($userWithLicense['mod_events']??0),'mod_operations'=>(int)($userWithLicense['mod_operations']??0),'mod_inventory'=>(int)($userWithLicense['mod_inventory']??0),'mod_clients'=>(int)($userWithLicense['mod_clients']??0),'mod_budgets'=>(int)($userWithLicense['mod_budgets']??0),'mod_appcc_registros'=>(int)($userWithLicense['mod_appcc_registros']??0),'mod_consultoria'=>(int)($userWithLicense['mod_consultoria']??0)]]);
