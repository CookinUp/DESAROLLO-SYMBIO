<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='PUT')Response::error('Metodo no permitido',405);
$authUser=Auth::authenticate();$body=getBody();$currentPassword=$body['currentPassword']??'';$newPassword=$body['newPassword']??'';
if(!$currentPassword)Response::error('La contrasena actual es requerida',400);if(!isValidPassword($newPassword))Response::error('La nueva contrasena debe tener al menos 8 caracteres, mayusculas, minusculas y numeros',400);
$user=Database::get('SELECT * FROM users WHERE id=?',[$authUser['id']]);if(!password_verify($currentPassword,$user['password_hash']))Response::error('Contrasena actual incorrecta',400);
$hash=password_hash($newPassword,PASSWORD_BCRYPT,['cost'=>12]);Database::run("UPDATE users SET password_hash=?,updated_at=NOW() WHERE id=?",[$hash,$authUser['id']]);Database::run('UPDATE sessions SET is_revoked=1 WHERE user_id=?',[$authUser['id']]);
Response::success([],'Contrasena actualizada correctamente');
