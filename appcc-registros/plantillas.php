<?php
require_once __DIR__.'/../config/bootstrap.php';
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$plantillas=Database::all('SELECT DISTINCT id,nombre,tipo,temperatura_min,temperatura_max,periodicidad,descripcion FROM appcc_plantillas WHERE es_global=1 ORDER BY tipo,nombre',[]);
Response::success(['plantillas'=>$plantillas]);
