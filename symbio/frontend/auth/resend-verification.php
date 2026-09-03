<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$body=getBody();
$email=strtolower(trim($body['email']??''));
if(!$email)Response::error('Email requerido',400);

$user=Database::get("SELECT u.*,l.status as license_status FROM users u LEFT JOIN licenses l ON l.client_id=u.client_id WHERE u.email=? AND u.email_verified=0",[$email]);
if(!$user)Response::error('Usuario no encontrado o ya verificado',404);

// Generar nuevo token
$newToken=generateToken(32);
$newExpires=futureDate(hours:24);
Database::run("UPDATE users SET email_verify_token=?,email_verify_expires_at=?,updated_at=NOW() WHERE id=?",[$newToken,$newExpires,$user['id']]);

// Reenviar email
$sent=Email::sendVerification($email,$user['first_name'],$newToken);
if($sent){
    Response::success([],'Email de verificación reenviado correctamente.');
}else{
    Response::error('Error al enviar el email. Contacta con soporte@cookinup.es',500);
}