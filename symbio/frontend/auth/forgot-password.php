<?php
require_once __DIR__.'/../config/bootstrap.php';
RateLimit::checkPasswordReset();
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
RateLimit::check('forgot_password',5,15);
$body=getBody();$email=strtolower(trim($body['email']??''));if(!isValidEmail($email))Response::error('Email invalido',400);
$user=Database::get('SELECT * FROM users WHERE email=?',[$email]);if(!$user)Response::success([],'Si el email existe, recibiras instrucciones en breve.');
$resetToken=generateToken(32);$resetExpires=futureDate(hours:1);Database::run("UPDATE users SET reset_token=?,reset_token_expires_at=?,updated_at=NOW() WHERE id=?",[$resetToken,$resetExpires,$user['id']]);
try{Email::sendPasswordReset($email,$user['first_name'],$resetToken);}catch(Throwable $e){error_log('[SYMBIO] Error enviando reset password: '.$e->getMessage());}
Response::success([],'Si el email existe, recibiras instrucciones en breve.');
