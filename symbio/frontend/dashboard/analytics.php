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

$costStats=safeGet("SELECT AVG(cost_per_portion) as avg_coste_pax,AVG(pvp) as avg_pvp,AVG(ratio_cost_income) as avg_food_cost,COUNT(*) as total FROM fichas_tecnicas WHERE client_id=? AND is_active=1 AND cost_per_portion>0",[$clientId]);
$topFichas=safeAll("SELECT ft.name,ft.cost_per_portion,ft.pvp,ft.ratio_cost_income,cf.carta_id FROM fichas_tecnicas ft LEFT JOIN carta_fichas cf ON cf.ficha_id=ft.id WHERE ft.client_id=? AND ft.is_active=1 AND ft.cost_per_portion>0 ORDER BY ft.cost_per_portion DESC LIMIT 20",[$clientId]);
$topRecetas=safeAll("SELECT name,net_cost_per_unit,net_unit,total_cost FROM base_recipes WHERE client_id=? AND is_active=1 AND net_cost_per_unit>0 ORDER BY net_cost_per_unit DESC LIMIT 5",[$clientId]);

$mesActual=date('Y-m');
$operativasStats=safeGet("SELECT COUNT(*) as total,SUM(CASE WHEN estado='cerrada' THEN 1 ELSE 0 END) as completadas FROM operativas_diarias WHERE client_id=? AND DATE_FORMAT(fecha,'%Y-%m')=?",[$clientId,$mesActual]);
$stockBajo=safeCount("SELECT COUNT(*) as cnt FROM semielaborados_stock WHERE client_id=? AND is_active=1 AND cantidad_minima>0 AND cantidad_disponible<cantidad_minima",[$clientId]);
$alertasPendientes=safeCount("SELECT COUNT(*) as cnt FROM stock_alertas WHERE client_id=? AND leida=0",[$clientId]);
$incidenciasAppcc=safeCount("SELECT COUNT(*) as cnt FROM appcc_registros WHERE client_id=? AND estado='incidencia' AND (accion_correctora IS NULL OR accion_correctora='')",[$clientId]);

// APPCC: cumplimiento mensual
$diasMes=cal_days_in_month(CAL_GREGORIAN,date('m'),date('Y'));
$diasConRegistros=safeGet("SELECT COUNT(DISTINCT DATE(fecha)) as dias FROM appcc_registros WHERE client_id=? AND mes_anio=?",[$clientId,$mesActual]);
$diasConReg=(int)($diasConRegistros['dias']??0);
$pctCumplimiento=$diasMes>0?round($diasConReg/$diasMes*100):0;
$diasSinRegistros=max(0,min(date('d'),$diasMes)-$diasConReg);

// Cartas con métricas
$cartasConMetricas=safeAll("SELECT c.id,c.name,AVG(ft.cost_per_portion) as avg_coste,AVG(ft.pvp) as avg_pvp,AVG(ft.ratio_cost_income) as avg_fc,COUNT(ft.id) as total_fichas FROM cartas c JOIN carta_fichas cf ON cf.carta_id=c.id JOIN fichas_tecnicas ft ON ft.id=cf.ficha_id WHERE c.client_id=? AND c.is_active=1 AND ft.cost_per_portion>0 GROUP BY c.id,c.name ORDER BY c.name",[$clientId]);

// Operativas de HOY por restaurante
$hoy=date('Y-m-d');
$operativasHoy=safeAll("SELECT od.restaurant_id,r.name as restaurant_name,od.estado,od.turno FROM operativas_diarias od LEFT JOIN restaurants r ON od.restaurant_id=r.id WHERE od.client_id=? AND od.fecha=? ORDER BY r.name,od.turno",[$clientId,$hoy]);

// Roles de usuarios activos
$rolesStats=safeAll("SELECT role,COUNT(*) as cnt FROM users WHERE client_id=? AND is_active=1 GROUP BY role ORDER BY cnt DESC",[$clientId]);

Response::success(['stats'=>$stats,'costStats'=>$costStats,'topFichas'=>$topFichas,'topRecetas'=>$topRecetas,'operativasStats'=>$operativasStats,'stockBajo'=>$stockBajo,'alertasPendientes'=>$alertasPendientes,'incidenciasAppcc'=>$incidenciasAppcc,'mesActual'=>$mesActual,'appccCumplimiento'=>$pctCumplimiento,'appccDiasSin'=>$diasSinRegistros,'appccDiasCon'=>$diasConReg,'cartasMetricas'=>$cartasConMetricas,'operativasHoy'=>$operativasHoy,'rolesStats'=>$rolesStats]);
