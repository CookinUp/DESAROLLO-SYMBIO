<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$body=getBody();$token=trim($body['token']??'');$password=$body['password']??'';if(!$token)Response::error('Token requerido',400);if(!isValidPassword($password))Response::error('La contrasena debe tener al menos 8 caracteres, mayusculas, minusculas y numeros',400);
$user=Database::get("SELECT * FROM users WHERE reset_token=? AND reset_token_expires_at>NOW()",[$token]);if(!$user)Response::error('Token invalido o expirado',400);
$passwordHash=password_hash($password,PASSWORD_BCRYPT,['cost'=>12]);Database::run("UPDATE users SET password_hash=?,reset_token=NULL,reset_token_expires_at=NULL,failed_attempts=0,locked_until=NULL,updated_at=NOW() WHERE id=?",[$passwordHash,$user['id']]);Database::run('UPDATE sessions SET is_revoked=1 WHERE user_id=?',[$user['id']]);
Response::success([],'Contrasena restablecida correctamente. Ya puedes iniciar sesion.');
