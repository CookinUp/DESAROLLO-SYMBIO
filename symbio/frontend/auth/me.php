<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$authUser=Auth::authenticate();$user=getUserWithLicense($authUser['id']);if(!$user)Response::notFound('Usuario no encontrado');
Response::success(['user'=>$user]);
