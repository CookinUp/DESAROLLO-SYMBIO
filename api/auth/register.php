<?php
require_once __DIR__.'/../config/bootstrap.php';
RateLimit::checkRegister();
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
RateLimit::check('register',5,60);
$body=getBody();$firstName=sanitize($body['firstName']??'');$lastName=sanitize($body['lastName']??'');$email=strtolower(trim($body['email']??''));$password=$body['password']??'';$companyName=sanitize($body['companyName']??'');$phone=sanitize($body['phone']??'');
$errors=[];if(!$firstName)$errors[]=['field'=>'firstName','message'=>'El nombre es requerido'];if(!$lastName)$errors[]=['field'=>'lastName','message'=>'El apellido es requerido'];if(!isValidEmail($email))$errors[]=['field'=>'email','message'=>'Email invalido'];if(!isValidPassword($password))$errors[]=['field'=>'password','message'=>'La contrasena debe tener al menos 8 caracteres, mayusculas, minusculas y numeros'];if($errors)Response::validationError($errors);
$existing=Database::get('SELECT id FROM users WHERE email=?',[$email]);if($existing)Response::error('Este email ya esta registrado',409);
$passwordHash=password_hash($password,PASSWORD_BCRYPT,['cost'=>12]);$verifyToken=generateToken(32);$verifyExpires=futureDate(hours:24);$demoEndsAt=futureDate(days:DEMO_DAYS);
$demoPlan=Database::get("SELECT id FROM plans WHERE code='demo'");if(!$demoPlan)Response::error('Error de configuracion del sistema',500);
try{Database::beginTransaction();$clientUuid=generateUuid();Database::run('INSERT INTO clients (uuid,company_name,email,phone) VALUES (?,?,?,?)',[$clientUuid,$companyName?$companyName:"$firstName $lastName",$email,$phone?:null]);$clientId=(int)Database::lastInsertId();$licenseUuid=generateUuid();Database::run("INSERT INTO licenses (uuid,client_id,plan_id,status,demo_ends_at) VALUES (?,?,?,'pending_verification',?)",[$licenseUuid,$clientId,$demoPlan['id'],$demoEndsAt]);$userUuid=generateUuid();Database::run("INSERT INTO users (uuid,client_id,role,first_name,last_name,email,password_hash,email_verify_token,email_verify_expires_at) VALUES (?,?,'admin',?,?,?,?,?,?)",[$userUuid,$clientId,$firstName,$lastName,$email,$passwordHash,$verifyToken,$verifyExpires]);$userId=(int)Database::lastInsertId();Database::commit();}catch(Exception $e){Database::rollback();error_log('[SYMBIO] Error en registro: '.$e->getMessage());Response::error('Error interno del servidor',500);}
// Email fuera del try/catch — si falla no afecta al registro
try{Email::sendVerification($email,$firstName,$verifyToken);}catch(Throwable $e){error_log('[SYMBIO] Error enviando email verificacion: '.$e->getMessage());}
// Notificar a superadmin de nueva licencia
try{require_once __DIR__.'/../config/notify-superadmin.php';notifySuperAdminNewLicense(['company_name'=>$companyName?$companyName:"$firstName $lastName",'email'=>$email,'id'=>$clientId],'Demo','pending_verification');}catch(Throwable $e){error_log('[NOTIFY_SA] '.$e->getMessage());}
// Nota: sendDemoStarted se enviará cuando el usuario verifique su email y active la demo
logActivity($userId,$clientId,'register','user',$userId);
Response::success(['email'=>$email],'Cuenta creada correctamente. Revisa tu email para verificar tu cuenta.',201);
