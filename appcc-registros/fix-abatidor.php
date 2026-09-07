<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=urldecode(getParam('token',''));
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
if($user['role']!=='superadmin')Response::forbidden('Solo superadmin');

$clientId=13;

// Ver los registros de abatidor con todos sus campos
$regs=Database::all("SELECT ar.id, ar.fecha, ar.temperatura, ar.valor_numerico, 
    ar.codigo_equipo, ar.nombre_item, ar.producto_limpieza, ar.metodo_limpieza, 
    ar.verificado_por, ar.observaciones
FROM appcc_registros ar 
JOIN appcc_equipos ae ON ar.equipo_id=ae.id 
WHERE ar.client_id=? AND ae.tipo='abatidor'
ORDER BY ar.fecha DESC LIMIT 10",[$clientId]);

Response::success(['registros'=>$regs,'total'=>count($regs)]);
