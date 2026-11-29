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

// Cartas con métricas (en vigor)
$cartasConMetricas=safeAll("SELECT c.id,c.name,AVG(ft.cost_per_portion) as avg_coste,AVG(ft.pvp) as avg_pvp,AVG(ft.ratio_cost_income) as avg_fc,COUNT(ft.id) as total_fichas FROM cartas c JOIN carta_fichas cf ON cf.carta_id=c.id JOIN fichas_tecnicas ft ON ft.id=cf.ficha_id WHERE c.client_id=? AND c.is_active=1 AND (c.en_vigor=1 OR c.en_vigor IS NULL) AND ft.cost_per_portion>0 GROUP BY c.id,c.name ORDER BY c.name",[$clientId]);

// Operativas de HOY por restaurante
$hoy=date('Y-m-d');
$operativasHoy=safeAll("SELECT od.restaurant_id,r.name as restaurant_name,od.estado,od.turno FROM operativas_diarias od LEFT JOIN restaurants r ON od.restaurant_id=r.id WHERE od.client_id=? AND od.fecha=? ORDER BY r.name,od.turno",[$clientId,$hoy]);

// Roles de usuarios activos
$rolesStats=safeAll("SELECT role,COUNT(*) as cnt FROM users WHERE client_id=? AND is_active=1 GROUP BY role ORDER BY cnt DESC",[$clientId]);

// Roles por restaurante (para filtro en KPI equipo activo)
$rolesPorRestaurante=safeAll("SELECT u.role,u.restaurant_id,r.name as restaurant_name,COUNT(*) as cnt FROM users u LEFT JOIN restaurants r ON u.restaurant_id=r.id WHERE u.client_id=? AND u.is_active=1 GROUP BY u.role,u.restaurant_id,r.name ORDER BY r.name,u.role",[$clientId]);

// Restaurantes con usuarios asignados (para el selector del KPI)
$restaurantesActivos=safeAll("SELECT DISTINCT r.id,r.name FROM users u JOIN restaurants r ON u.restaurant_id=r.id WHERE u.client_id=? AND u.is_active=1 AND u.restaurant_id IS NOT NULL ORDER BY r.name",[$clientId]);

// Cartas activas (en vigor) con info de temporada
$cartasActivas=safeAll("SELECT c.id,c.name,c.season,c.year,c.is_active,c.en_vigor,c.restaurant_id,
    r.name as restaurant_name,r.es_temporada,r.fecha_apertura_temporada,r.fecha_cierre_temporada
    FROM cartas c
    LEFT JOIN restaurants r ON c.restaurant_id=r.id
    WHERE c.client_id=? AND c.is_active=1 AND (c.en_vigor=1 OR c.en_vigor IS NULL)
    ORDER BY r.name,c.name",[$clientId]);

// Timeline: revisiones BCG recientes (últimos 90 días)
$timelineRevisiones=safeAll("SELECT cr.id,cr.carta_id,cr.fecha_revision,cr.fecha_inicio,cr.fecha_fin,
    c.name as carta_name,c.restaurant_id,r.name as restaurant_name,
    COUNT(crp.id) as total_platos,
    SUM(CASE WHEN crp.clasificacion_global='estrella' THEN 1 ELSE 0 END) as estrellas,
    SUM(CASE WHEN crp.clasificacion_global='vaca' THEN 1 ELSE 0 END) as vacas,
    SUM(CASE WHEN crp.clasificacion_global='perro' THEN 1 ELSE 0 END) as perros,
    SUM(CASE WHEN crp.clasificacion_global='puzzle' THEN 1 ELSE 0 END) as puzzles
    FROM carta_revisiones cr
    JOIN cartas c ON cr.carta_id=c.id
    LEFT JOIN restaurants r ON c.restaurant_id=r.id
    LEFT JOIN carta_revision_platos crp ON crp.revision_id=cr.id
    WHERE c.client_id=? AND cr.fecha_revision>=DATE_SUB(NOW(),INTERVAL 90 DAY)
    GROUP BY cr.id,cr.carta_id,cr.fecha_revision,cr.fecha_inicio,cr.fecha_fin,c.name,c.restaurant_id,r.name
    ORDER BY cr.fecha_revision DESC
    LIMIT 20",[$clientId]);

// Timeline: revisiones de staff recientes (últimos 90 días)
$timelineStaff=safeAll("SELECT csr.id,csr.carta_id,csr.fecha_revision,csr.periodo_label,
    csr.recomendacion,csr.staff_real,csr.staff_sugerido,
    c.name as carta_name,c.restaurant_id,r.name as restaurant_name
    FROM carta_staff_revisiones csr
    JOIN cartas c ON csr.carta_id=c.id
    LEFT JOIN restaurants r ON c.restaurant_id=r.id
    WHERE c.client_id=? AND csr.fecha_revision>=DATE_SUB(NOW(),INTERVAL 90 DAY)
    ORDER BY csr.fecha_revision DESC
    LIMIT 10",[$clientId]);

// Timeline: cambios de composición recientes (últimos 30 días)
$timelineComposicion=safeAll("SELECT cf.carta_id,cf.created_at,
    c.name as carta_name,c.restaurant_id,r.name as restaurant_name,
    COUNT(cf.id) as cambios,
    GROUP_CONCAT(ft.name ORDER BY cf.created_at DESC SEPARATOR ', ') as fichas_nombres
    FROM carta_fichas cf
    JOIN cartas c ON cf.carta_id=c.id
    LEFT JOIN restaurants r ON c.restaurant_id=r.id
    LEFT JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id
    WHERE c.client_id=? AND cf.created_at>=DATE_SUB(NOW(),INTERVAL 30 DAY)
    GROUP BY cf.carta_id,DATE(cf.created_at),c.name,c.restaurant_id,r.name
    ORDER BY cf.created_at DESC
    LIMIT 10",[$clientId]);


// ── APPCC POR RESTAURANTE ─────────────────────────────────────────────────────
// ── MENÚS DE EVENTOS CON MÉTRICAS ────────────────────────────────────────────
$menuEventosKpi = safeAll("
    SELECT
        me.id,
        me.nombre_evento,
        me.fecha_evento,
        me.n_personas,
        me.estado,
        me.estado_presupuesto,
        me.pvp_recomendado,
        me.restaurant_id,
        r.name as restaurant_name,
        COALESCE((
            SELECT SUM(mc.coste_pax)
            FROM menu_composicion mc
            WHERE mc.menu_id = me.id
        ) + COALESCE((
            SELECT mcb.coste_aperitivo + mcb.coste_bebida
            FROM menu_copa_bienvenida mcb
            WHERE mcb.menu_id = me.id LIMIT 1
        ), 0), 0) as coste_pax
    FROM menus_eventos me
    LEFT JOIN restaurants r ON me.restaurant_id = r.id
    WHERE me.client_id = ? AND me.is_active = 1 AND COALESCE(me.estado_evento, 'activo') = 'activo'
    ORDER BY me.fecha_evento ASC
", [$clientId]);

$menuEventosStats = [
    'total_activos'   => 0,
    'pvp_total'       => 0.0,
    'pvp_pax_medio'   => 0.0,
    'coste_pax_medio' => 0.0,
    'fc_medio'        => 0.0,
    'menus'           => [],
];
$fcSum = 0; $fcCount = 0;
foreach ($menuEventosKpi as $m) {
    $nPax     = max(1, (int)($m['n_personas'] ?? 1));
    $costePax = (float)($m['coste_pax'] ?? 0);
    $pvpRec   = (float)($m['pvp_recomendado'] ?? 0);
    $pvpTotal = $pvpRec * $nPax;
    $fc = ($pvpRec > 0) ? round($costePax / $pvpRec * 100, 1) : 0;
    $menuEventosStats['total_activos']++;
    $menuEventosStats['pvp_total'] += $pvpTotal;
    if ($fc > 0) { $fcSum += $fc; $fcCount++; }
    $menuEventosStats['menus'][] = [
        'id'                => (int)$m['id'],
        'nombre_evento'     => $m['nombre_evento'],
        'fecha_evento'      => $m['fecha_evento'],
        'n_personas'        => $nPax,
        'estado'            => $m['estado_evento'],
        'estado_presupuesto'=> $m['estado_presupuesto'],
        'pvp_pax'           => round($pvpRec, 2),
        'pvp_total'         => round($pvpTotal, 2),
        'coste_pax'         => round($costePax, 2),
        'fc'                => $fc,
        'restaurant_name'   => $m['restaurant_name'],
    ];
}
if ($menuEventosStats['total_activos'] > 0) {
    $menuEventosStats['pvp_total']       = round($menuEventosStats['pvp_total'], 2);
    $menuEventosStats['pvp_pax_medio']   = round(
        array_sum(array_column($menuEventosStats['menus'], 'pvp_pax')) / $menuEventosStats['total_activos'], 2
    );
    $menuEventosStats['coste_pax_medio'] = round(
        array_sum(array_column($menuEventosStats['menus'], 'coste_pax')) / $menuEventosStats['total_activos'], 2
    );
    $menuEventosStats['fc_medio'] = $fcCount > 0 ? round($fcSum / $fcCount, 1) : 0;
}

// Obtener todos los restaurantes activos del cliente
$restaurantesActivos = safeAll("SELECT r.id, r.name, r.es_temporada, r.fecha_apertura_temporada, r.fecha_cierre_temporada FROM restaurants r WHERE r.client_id=? AND r.is_active=1 AND EXISTS (SELECT 1 FROM appcc_equipos ae WHERE ae.restaurant_id=r.id AND ae.activo=1) ORDER BY r.name", [$clientId]);

$appccPorRestaurante = [];
$hoyDate = date('Y-m-d');
$diaActual = (int)date('d');

foreach ($restaurantesActivos as $rest) {
    $restId = (int)$rest['id'];
    
    // Verificar si está en temporada (si es restaurante de temporada)
    $enTemporada = true;
    if ($rest['es_temporada']) {
        $apertura = $rest['fecha_apertura_temporada'];
        $cierre   = $rest['fecha_cierre_temporada'];
        if ($apertura && $cierre) {
            // Comparar solo mes-día para temporada anual
            $hoyMD = date('m-d');
            $aperMD = substr($apertura, 5); // MM-DD
            $cierMD = substr($cierre, 5);   // MM-DD
            if ($aperMD <= $cierMD) {
                $enTemporada = ($hoyMD >= $aperMD && $hoyMD <= $cierMD);
            } else {
                // Temporada cruza año (ej: oct-mar)
                $enTemporada = ($hoyMD >= $aperMD || $hoyMD <= $cierMD);
            }
        }
    }
    
    // Incidencias pendientes de este restaurante
    $incidencias = safeCount("SELECT COUNT(*) as cnt FROM appcc_registros WHERE client_id=? AND restaurant_id=? AND estado='incidencia' AND (accion_correctora IS NULL OR accion_correctora='')", [$clientId, $restId]);
    
    // Cumplimiento mensual de este restaurante
    $diasConReg_r = (int)(safeGet("SELECT COUNT(DISTINCT DATE(fecha)) as dias FROM appcc_registros WHERE client_id=? AND restaurant_id=? AND mes_anio=?", [$clientId, $restId, $mesActual])['dias'] ?? 0);
    $pctCumpl_r = $diasMes > 0 ? round($diasConReg_r / $diasMes * 100) : 0;
    $diasSin_r = max(0, min($diaActual, $diasMes) - $diasConReg_r);
    
    // Estado del cierre mensual
    $cierreMes = safeGet("SELECT id, cerrado_por, created_at FROM appcc_cierres_mes WHERE client_id=? AND restaurant_id=? AND mes_anio=?", [$clientId, $restId, $mesActual]);
    $cierreCerrado = !empty($cierreMes);
    
    // ¿Tiene registros este mes? (para saber si APPCC aplica)
    $tieneRegistros = safeCount("SELECT COUNT(*) as cnt FROM appcc_registros WHERE client_id=? AND restaurant_id=? AND mes_anio=?", [$clientId, $restId, $mesActual]) > 0;
    
    $appccPorRestaurante[] = [
        'restaurant_id'   => $restId,
        'restaurant_name' => $rest['name'],
        'en_temporada'    => $enTemporada,
        'es_temporada'    => (bool)$rest['es_temporada'],
        'incidencias'     => $incidencias,
        'cumplimiento'    => $pctCumpl_r,
        'dias_con_reg'    => $diasConReg_r,
        'dias_sin_reg'    => $diasSin_r,
        'cierre_cerrado'  => $cierreCerrado,
        'cierre_fecha'    => $cierreMes['created_at'] ?? null,
        'tiene_registros' => $tieneRegistros,
    ];
}

Response::success([
    'stats'=>$stats,
    'costStats'=>$costStats,
    'topFichas'=>$topFichas,
    'topRecetas'=>$topRecetas,
    'operativasStats'=>$operativasStats,
    'stockBajo'=>$stockBajo,
    'alertasPendientes'=>$alertasPendientes,
    'incidenciasAppcc'=>$incidenciasAppcc,
    'mesActual'=>$mesActual,
    'appccCumplimiento'=>$pctCumplimiento,
    'appccDiasSin'=>$diasSinRegistros,
    'appccDiasCon'=>$diasConReg,
    'cartasMetricas'=>$cartasConMetricas,
    'operativasHoy'=>$operativasHoy,
    'rolesStats'=>$rolesStats,
    'rolesPorRestaurante'=>$rolesPorRestaurante,
    'restaurantesActivos'=>$restaurantesActivos,
    'cartasActivas'=>$cartasActivas,
    'cartasConMetricas'=>$cartasConMetricas,
    'timelineRevisiones'=>$timelineRevisiones,
    'timelineStaff'=>$timelineStaff,
    'timelineComposicion'=>$timelineComposicion,
    'menuEventosStats'=>$menuEventosStats,
    'appccPorRestaurante'=>$appccPorRestaurante,
]);
