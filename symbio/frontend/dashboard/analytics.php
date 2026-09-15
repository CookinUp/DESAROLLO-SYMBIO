<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);
if(!$clientId)Response::error('Cliente no identificado',400);

function safeCount($sql,$params){try{$r=Database::get($sql,$params);return(int)($r['cnt']??0);}catch(Exception $e){return 0;}}
function safeGet($sql,$params){try{return Database::get($sql,$params);}catch(Exception $e){return null;}}
function safeAll($sql,$params){try{return Database::all($sql,$params);}catch(Exception $e){return[];}}

$stats=[
    'suppliers'  =>safeCount('SELECT COUNT(*) as cnt FROM suppliers WHERE client_id=? AND is_active=1',[$clientId]),
    'products'   =>safeCount('SELECT COUNT(*) as cnt FROM products WHERE client_id=? AND is_active=1',[$clientId]),
    'recipes'    =>safeCount('SELECT COUNT(*) as cnt FROM base_recipes WHERE client_id=? AND is_active=1',[$clientId]),
    'fichas'     =>safeCount('SELECT COUNT(*) as cnt FROM fichas_tecnicas WHERE client_id=? AND is_active=1',[$clientId]),
    'cartas'     =>safeCount('SELECT COUNT(*) as cnt FROM cartas WHERE client_id=? AND is_active=1',[$clientId]),
    'menus'      =>safeCount('SELECT COUNT(*) as cnt FROM menus_eventos WHERE client_id=? AND is_active=1',[$clientId]),
    'restaurants'=>safeCount('SELECT COUNT(*) as cnt FROM restaurants WHERE client_id=? AND is_active=1',[$clientId]),
    'users'      =>safeCount('SELECT COUNT(*) as cnt FROM users WHERE client_id=? AND is_active=1',[$clientId]),
    'clients'    =>safeCount('SELECT COUNT(*) as cnt FROM business_clients WHERE client_id=? AND is_active=1',[$clientId]),
];

$costStats=safeGet("SELECT AVG(cost_per_portion) as avg_coste_pax,AVG(pvp_sin_iva) as avg_pvp,AVG(ratio_cost_income) as avg_food_cost,COUNT(*) as total FROM fichas_tecnicas WHERE client_id=? AND is_active=1 AND cost_per_portion>0",[$clientId]);
$topFichas=safeAll("SELECT name,cost_per_portion,pvp_sin_iva,ratio_cost_income FROM fichas_tecnicas WHERE client_id=? AND is_active=1 AND cost_per_portion>0 ORDER BY cost_per_portion DESC LIMIT 5",[$clientId]);
$topRecetas=safeAll("SELECT name,net_cost_per_unit,net_unit,total_cost FROM base_recipes WHERE client_id=? AND is_active=1 AND net_cost_per_unit>0 ORDER BY net_cost_per_unit DESC LIMIT 5",[$clientId]);

$mesActual=date('Y-m');
$operativasStats=safeGet("SELECT COUNT(*) as total,SUM(CASE WHEN estado='completado' THEN 1 ELSE 0 END) as completadas FROM operativas_diarias WHERE client_id=? AND DATE_FORMAT(fecha,'%Y-%m')=?",[$clientId,$mesActual]);
$stockBajo=safeCount("SELECT COUNT(*) as cnt FROM semielaborados_stock WHERE client_id=? AND is_active=1 AND cantidad_minima>0 AND cantidad_disponible<cantidad_minima",[$clientId]);
$alertasPendientes=safeCount("SELECT COUNT(*) as cnt FROM stock_alertas WHERE client_id=? AND leida=0",[$clientId]);
$incidenciasAppcc=safeCount("SELECT COUNT(*) as cnt FROM appcc_registros WHERE client_id=? AND estado='incidencia' AND (accion_correctora IS NULL OR accion_correctora='')",[$clientId]);

Response::success(['stats'=>$stats,'costStats'=>$costStats,'topFichas'=>$topFichas,'topRecetas'=>$topRecetas,'operativasStats'=>$operativasStats,'stockBajo'=>$stockBajo,'alertasPendientes'=>$alertasPendientes,'incidenciasAppcc'=>$incidenciasAppcc,'mesActual'=>$mesActual]);
