<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$body=getBody();$refreshToken=trim($body['refreshToken']??'');if($refreshToken)Database::run('UPDATE sessions SET is_revoked=1 WHERE refresh_token=?',[$refreshToken]);
Response::success([],'Sesion cerrada correctamente');
