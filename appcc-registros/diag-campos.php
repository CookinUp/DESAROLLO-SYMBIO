<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=urldecode(getParam('token',''));
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??0);

$registros=Database::all("SELECT ar.id, ar.fecha, ae.tipo as equipo_tipo,
    ar.temperatura, ar.valor_numerico, ar.estado, ar.observaciones,
    ar.codigo_equipo, ar.producto_limpieza, ar.metodo_limpieza, ar.verificado_por
FROM appcc_registros ar 
JOIN appcc_equipos ae ON ar.equipo_id=ae.id 
WHERE ar.client_id=? 
AND ae.tipo IN ('anisakis','trazabilidad','desinfeccion_verduras','agua_cloro')
ORDER BY ar.id DESC LIMIT 20",[$clientId]);

Response::success(['registros'=>$registros]);
