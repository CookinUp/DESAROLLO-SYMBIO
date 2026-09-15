<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Solo POST',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
if(!in_array($user['role'],['admin','superadmin']))Response::forbidden('Solo admin');
$clientId=(int)($user['clientId']??0);

$hoy=date('Y-m-d');$ayer=date('Y-m-d',strtotime('-1 day'));
$nuevas=0;

// Equipos diarios sin registro de ayer
$equipos=Database::all("SELECT ae.id,ae.nombre,ae.tipo,ae.restaurant_id,r.name as rname FROM appcc_equipos ae JOIN restaurants r ON ae.restaurant_id=r.id WHERE ae.client_id=? AND ae.activo=1 AND ae.periodicidad='diaria'",[$clientId]);
foreach($equipos as $eq){
    $reg=Database::get("SELECT id FROM appcc_registros WHERE equipo_id=? AND fecha=? AND client_id=?",[$eq['id'],$ayer,$clientId]);
    if(!$reg){
        $msg="⚠️ Sin registro: {$eq['nombre']} ({$eq['rname']}) — ".date('d/m/Y',strtotime($ayer));
        $existe=Database::get("SELECT id FROM stock_alertas WHERE client_id=? AND restaurant_id=? AND mensaje=? AND DATE(created_at)=?",[$clientId,$eq['restaurant_id'],$msg,$hoy]);
        if(!$existe){try{Database::run("INSERT INTO stock_alertas (client_id,restaurant_id,stock_id,tipo,mensaje,leida) VALUES (?,?,0,'appcc_pendiente',?,0)",[$clientId,$eq['restaurant_id'],$msg]);$nuevas++;}catch(Exception $e){}}
    }
}

// Incidencias sin resolver >48h
$incidencias=Database::all("SELECT ar.id,ar.fecha,ae.nombre,ae.restaurant_id,r.name as rname FROM appcc_registros ar JOIN appcc_equipos ae ON ar.equipo_id=ae.id JOIN restaurants r ON ae.restaurant_id=r.id WHERE ar.client_id=? AND ar.estado='incidencia' AND (ar.accion_correctora IS NULL OR ar.accion_correctora='') AND ar.fecha < DATE_SUB(NOW(),INTERVAL 48 HOUR)",[$clientId]);
foreach($incidencias as $inc){
    $msg="🔴 Incidencia sin resolver: {$inc['nombre']} ({$inc['rname']}) — desde ".date('d/m/Y',strtotime($inc['fecha']));
    $existe=Database::get("SELECT id FROM stock_alertas WHERE client_id=? AND restaurant_id=? AND mensaje=? AND DATE(created_at)=?",[$clientId,$inc['restaurant_id'],$msg,$hoy]);
    if(!$existe){try{Database::run("INSERT INTO stock_alertas (client_id,restaurant_id,stock_id,tipo,mensaje,leida) VALUES (?,?,0,'appcc_incidencia',?,0)",[$clientId,$inc['restaurant_id'],$msg]);$nuevas++;}catch(Exception $e){}}
}

// Equipos semanales >8 días sin registro
$semanales=Database::all("SELECT ae.id,ae.nombre,ae.restaurant_id,r.name as rname FROM appcc_equipos ae JOIN restaurants r ON ae.restaurant_id=r.id WHERE ae.client_id=? AND ae.activo=1 AND ae.periodicidad='semanal'",[$clientId]);
foreach($semanales as $eq){
    $ult=Database::get("SELECT fecha FROM appcc_registros WHERE equipo_id=? AND client_id=? ORDER BY fecha DESC LIMIT 1",[$eq['id'],$clientId]);
    if(!$ult||strtotime($ult['fecha'])<strtotime('-8 days')){
        $msg="⚠️ Control semanal pendiente: {$eq['nombre']} ({$eq['rname']}) — sin registro en 8 días";
        $existe=Database::get("SELECT id FROM stock_alertas WHERE client_id=? AND restaurant_id=? AND mensaje=? AND DATE(created_at)=?",[$clientId,$eq['restaurant_id'],$msg,$hoy]);
        if(!$existe){try{Database::run("INSERT INTO stock_alertas (client_id,restaurant_id,stock_id,tipo,mensaje,leida) VALUES (?,?,0,'appcc_semanal',?,0)",[$clientId,$eq['restaurant_id'],$msg]);$nuevas++;}catch(Exception $e){}}
    }
}

Response::success(['nuevas'=>$nuevas],"$nuevas nuevas alertas APPCC generadas");
