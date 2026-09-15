<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$body=getBody();$refreshToken=trim($body['refreshToken']??'');if(!$refreshToken)Response::unauthorized('Refresh token requerido');
$payload=JWT::decode($refreshToken,JWT_REFRESH_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Refresh token invalido o expirado');
$session=Database::get("SELECT * FROM sessions WHERE refresh_token=? AND is_revoked=0 AND expires_at>NOW()",[$refreshToken]);if(!$session)Response::unauthorized('Sesion invalida o expirada');
$userWithLicense=getUserWithLicense($payload['id']);if(!$userWithLicense||!$userWithLicense['is_active'])Response::unauthorized('Usuario no valido');
Response::success(['accessToken'=>JWT::generateAccessToken($userWithLicense)]);
