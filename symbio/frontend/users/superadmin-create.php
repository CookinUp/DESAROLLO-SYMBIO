<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::requireSuperAdmin();
$body=getBody();
$firstName=sanitize($body['firstName']??'');$lastName=sanitize($body['lastName']??'');$email=strtolower(trim($body['email']??''));$password=$body['password']??'';$role=sanitize($body['role']??'admin');$clientId=isset($body['clientId'])?(int)$body['clientId']:null;$zeroCost=!empty($body['zeroCost']);
if(!$firstName||!$lastName||!isValidEmail($email)||!$password)Response::error('Datos incompletos',400);
if(!in_array($role,['admin','chef','staff']))Response::error('Rol no válido',400);
$existing=Database::get('SELECT id FROM users WHERE email=?',[$email]);if($existing)Response::error('Este email ya está registrado',409);
// Si es admin y zeroCost, crear cliente con licencia gratuita
if($role==='admin'&&!$clientId){
    $companyName=sanitize($body['companyName']??"$firstName $lastName");
    $clientUuid=generateUuid();Database::run('INSERT INTO clients (uuid,company_name,email) VALUES (?,?,?)',[$clientUuid,$companyName,$email]);
    $clientId=(int)Database::lastInsertId();
    $plan=Database::get("SELECT id FROM plans WHERE code=?",[$zeroCost?'empresa_premium':'demo']);
    $licenseUuid=generateUuid();
    $status=$zeroCost?'active':'demo';
    $demoEndsAt=$zeroCost?null:futureDate(days:DEMO_DAYS);
    $periodEnd=$zeroCost?date('Y-m-d H:i:s',strtotime('+10 years')):null;
    $notes=$zeroCost?'Cuenta gratuita creada por SuperAdmin':'';
    Database::run("INSERT INTO licenses (uuid,client_id,plan_id,status,demo_ends_at,activated_at,current_period_start,current_period_end,notes) VALUES (?,?,?,?,?,?,?,?,?)",[$licenseUuid,$clientId,$plan['id'],$status,$demoEndsAt,$zeroCost?now():null,$zeroCost?now():null,$periodEnd,$notes]);
}
$passwordHash=password_hash($password,PASSWORD_BCRYPT,['cost'=>12]);$userUuid=generateUuid();
Database::run("INSERT INTO users (uuid,client_id,role,first_name,last_name,email,password_hash,is_active,email_verified) VALUES (?,?,?,?,?,?,?,1,1)",[$userUuid,$clientId,$role,$firstName,$lastName,$email,$passwordHash]);
$newId=(int)Database::lastInsertId();
logActivity($user['id'],null,'superadmin_create_user','user',$newId,"zeroCost=$zeroCost");
Response::success(['userId'=>$newId,'clientId'=>$clientId,'zeroCost'=>$zeroCost],'Usuario creado correctamente',201);
