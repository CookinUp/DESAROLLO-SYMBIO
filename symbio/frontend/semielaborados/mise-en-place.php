<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);
$partidaId=(int)getParam('partida_id',0);

// Obtener mise en place de las fichas de la carta, agrupadas por partida
// Deduplicar por nombre (aunque tengan distinta ID)
$tipoFiltro=getParam('tipo',''); // preparacion | subreceta | otro
$q="SELECT DISTINCT fmp.elaboration as nombre,fmp.tipo,fmp.conservation,fmp.observations,ft.partida_id,p.name as partida_name,ft.id as ficha_id,ft.name as ficha_name FROM carta_fichas cf JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id JOIN ficha_mise_en_place fmp ON fmp.ficha_id=ft.id LEFT JOIN partidas p ON ft.partida_id=p.id WHERE cf.carta_id=? AND cf.is_active=1 AND fmp.elaboration IS NOT NULL AND fmp.elaboration!=''";
$params=[$cartaId];
if($tipoFiltro){$q.=' AND fmp.tipo=?';$params[]=$tipoFiltro;}
if($partidaId){$q.=' AND ft.partida_id=?';$params[]=$partidaId;}
$q.=' ORDER BY p.name,fmp.elaboration';
$all=Database::all($q,$params);

// Deduplicar por nombre (case-insensitive)
$seen=[];$mises=[];
foreach($all as $m){
    $key=strtolower(trim($m['nombre']));
    if(!isset($seen[$key])){$seen[$key]=true;$mises[]=$m;}
}

// Obtener partidas disponibles en esta carta
$partidas=Database::all("SELECT DISTINCT p.id,p.name FROM carta_fichas cf JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id JOIN partidas p ON ft.partida_id=p.id WHERE cf.carta_id=? AND cf.is_active=1 ORDER BY p.name",[$cartaId]);

Response::success(['mises'=>$mises,'partidas'=>$partidas,'total'=>count($mises)]);
