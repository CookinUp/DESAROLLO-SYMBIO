<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);$isSA=$user['role']==='superadmin';
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);

$carta=$isSA?Database::get('SELECT * FROM cartas WHERE id=? AND is_active=1',[$cartaId]):Database::get('SELECT * FROM cartas WHERE id=? AND client_id=? AND is_active=1',[$cartaId,$clientId]);
if(!$carta)Response::notFound('Carta no encontrada');

$estructura=Database::get('SELECT * FROM carta_staff_estructura WHERE carta_id=? ORDER BY id DESC LIMIT 1',[$cartaId]);
if(!$estructura)Response::error('Sin estructura de staff definida',404);

$detalle=Database::all('SELECT d.*,p.name as posicion_name FROM carta_staff_detalle d LEFT JOIN staff_posiciones p ON d.posicion_id=p.id WHERE d.estructura_id=? ORDER BY p.sort_order,d.id',[$estructura['id']]);
$lastRev=Database::get('SELECT * FROM carta_revisiones WHERE carta_id=? ORDER BY fecha_revision DESC LIMIT 1',[$cartaId]);

// ── Temporada del restaurante (DEBE ir ANTES de los cálculos) ──
$restaurantTemporada=null;
if(!empty($carta['restaurant_id'])){
    $restaurantTemporada=Database::get('SELECT es_temporada,fecha_apertura_temporada,fecha_cierre_temporada,name,logo_url,address,city FROM restaurants WHERE id=? AND is_active=1',[$carta['restaurant_id']]);
}
$esTemporada=!empty($restaurantTemporada['es_temporada']);
$fechaApertura=$restaurantTemporada['fecha_apertura_temporada']??null;
$fechaCierre=$restaurantTemporada['fecha_cierre_temporada']??null;
$diasTemporada=null;
if($esTemporada&&$fechaApertura&&$fechaCierre){
    $diff=round((strtotime($fechaCierre)-strtotime($fechaApertura))/86400);
    if($diff>0)$diasTemporada=$diff;
}

// Logos
$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$restaurantLogo='';$restaurantName='';$restaurantAddr='';
// Usar datos ya cargados de restaurantTemporada, o buscar por client_id como fallback
$restaurant=$restaurantTemporada;
if(!$restaurant&&$clientId){
    $restaurant=Database::get('SELECT name,logo_url,address,city FROM restaurants WHERE client_id=? AND is_active=1 LIMIT 1',[$clientId]);
}
if($restaurant){
    $restaurantLogo=$restaurant['logo_url']??'';
    $restaurantName=$restaurant['name']??'';
    $restaurantAddr=trim(($restaurant['address']??'').' '.($restaurant['city']??''));
    if($restaurantLogo&&!str_starts_with($restaurantLogo,'http')){
        $restaurantLogo='https://symbio.cookinup.es/uploads/'.$restaurantLogo;
    }
}

// Cálculos
$semanas=52.5;
$e=$estructura;

// Vacaciones pagadas: no cuentan como ausencias
$vacacionesPagadas=!empty($e['vacaciones_pagadas']);
$vacacionesAusencia=$vacacionesPagadas?0:(int)$e['dias_vacaciones'];

// Días apertura ajustados a temporada
$diasAperturaAnio=$esTemporada&&$diasTemporada
    ?$diasTemporada
    :($e['cierre_vacaciones']?((int)$e['dias_apertura_semana']*$semanas-(int)$e['dias_cierre_vacaciones']):(int)$e['dias_apertura_semana']*$semanas);

// Días libres ajustados al período real
$semanasApertura=$esTemporada&&$diasTemporada?$diasTemporada/7:(int)$e['dias_apertura_semana']*$semanas/7;
$diasLibresAnio=$esTemporada&&$diasTemporada?(float)$e['dias_libres_semana']*$semanasApertura:(float)$e['dias_libres_semana']*$semanas;

// Ausencias y días laborables ajustados al período
$totalAusencias=$vacacionesAusencia+(int)$e['dias_festivos']+$diasLibresAnio+(float)$e['absentismo'];
$diasLaborables=$esTemporada&&$diasTemporada?$diasTemporada-$totalAusencias:365-$totalAusencias;
$diasEfectivos=max(0,$diasLaborables);
$ratioOnOff=$diasAperturaAnio>0?$diasEfectivos/$diasAperturaAnio:0;

// Servicios ajustados a temporada
$serviciosSemana=(int)$e['dias_apertura_semana']*(int)$e['n_servicios_dia'];
$serviciosAnio=$esTemporada&&$diasTemporada?$diasTemporada*(int)$e['n_servicios_dia']:$serviciosSemana*$semanas;
$cubiertosServicio=(int)$e['n_servicios_dia']>0?(int)$e['cubiertos_previstos_dia']/(int)$e['n_servicios_dia']:0;

// Staff — detectar KP por nombre (robusto)
$isKP=fn($d)=>stripos($d['posicion_name']??$d['posicion_nombre']??'','kitchen porter')!==false||stripos($d['posicion_name']??$d['posicion_nombre']??'','stewarding')!==false||stripos($d['posicion_name']??$d['posicion_nombre']??'','pinche')!==false;
$staffCocina=array_sum(array_map(fn($d)=>$isKP($d)?0:(int)$d['cantidad'],$detalle));
$kpTotal=array_sum(array_map(fn($d)=>$isKP($d)?(int)$d['cantidad']:0,$detalle));
$staffTotal=array_sum(array_column($detalle,'cantidad'));
$turnosPartidosTotal=array_sum(array_column($detalle,'n_turnos_partidos'));

$costeTotalMes=array_sum(array_map(fn($d)=>(float)$d['coste_total_mes'],$detalle));
$costeTotalDia=$diasAperturaAnio>0?($costeTotalMes*12)/$diasAperturaAnio:0;
$costeLaboralCubierto=(int)$e['cubiertos_previstos_dia']>0?$costeTotalDia/(int)$e['cubiertos_previstos_dia']:0;
$ratioCostesLab=(float)$e['facturacion_prevista_dia']>0?($costeTotalDia/(float)$e['facturacion_prevista_dia'])*100:0;
$prodPrevista=$staffTotal>0?(float)$e['facturacion_prevista_dia']/$staffTotal:0;
$facRealDia=(float)($e['facturacion_real_dia']??$lastRev['facturacion_dia_real']??0);
$prodReal=$staffTotal>0&&$facRealDia>0?$facRealDia/$staffTotal:0;
$diffProd=$prodPrevista>0?(($prodReal/$prodPrevista)-1)*100:0;
$recomendacion='MANTENER STAFF';$recColor='#27ae60';
$facturacionSuperior=(float)($e['facturacion_real_dia']??0)>(float)($e['facturacion_prevista_dia']??0);
if($prodReal>0&&$prodPrevista>0){
    if($diffProd<-10){$recomendacion='AUMENTAR STAFF';$recColor='#c0392b';}
    elseif($diffProd>15&&!$facturacionSuperior){$recomendacion='REDUCIR STAFF';$recColor='#2980b9';}
    // Si facturación real > prevista, el equipo trabaja más de lo esperado → MANTENER STAFF
}

function f2($v){return number_format((float)$v,2,',','.');}
function f1($v){return number_format((float)$v,1,',','.');}
function xe2($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}

// Filas detalle
$detalleRows='';
foreach($detalle as $d){
    $sal=(float)$d['salario_bruto_mes'];$pct=(float)$d['porcentaje_costes_laborales'];
    $cl=(float)$d['costes_laborales_mes'];$total=(float)$d['coste_total_mes'];$cant=(int)$d['cantidad'];
    $tp=(int)($d['n_turnos_partidos']??0);
    $esKP=$isKP($d);
    $rowStyle=$esKP?"style='background:#fff8f0;'":'';
    $detalleRows.="<tr {$rowStyle}>
        <td>".xe2($d['posicion_name']??$d['posicion_nombre']??'—').($esKP?" <span style='font-size:9px;color:#c2410c'>(KP)</span>":'')."</td>
        <td style='text-align:center'>{$cant}</td>
        <td style='text-align:right'>".f2($sal)." €</td>
        <td style='text-align:center'>{$pct}%</td>
        <td style='text-align:right;color:#27ae60'>".f2($cl)." €</td>
        <td style='text-align:right;font-weight:700;color:#c0392b'>".f2($total)." €</td>
        <td style='text-align:center'>".($tp>0?"<strong style='color:#7c3aed'>{$tp}</strong>":'—')."</td>
        <td style='text-align:center'>".xe2($d['tipo_contrato']??'')."</td>
    </tr>";
}
$totalSal=array_sum(array_map(fn($d)=>(float)$d['salario_bruto_mes']*(int)$d['cantidad'],$detalle));
$totalCL=array_sum(array_map(fn($d)=>(float)$d['costes_laborales_mes']*(int)$d['cantidad'],$detalle));
$detalleRows.="<tr style='background:#f5f0eb;font-weight:700;border-top:2px solid #1a1a1a'>
    <td>TOTAL ({$staffCocina} cocina + {$kpTotal} KP)</td><td style='text-align:center'>{$staffTotal}</td>
    <td style='text-align:right'>".f2($totalSal)." €</td><td></td>
    <td style='text-align:right;color:#27ae60'>".f2($totalCL)." €</td>
    <td style='text-align:right;color:#c0392b'>".f2($costeTotalMes)." €</td>
    <td style='text-align:center;color:#7c3aed'>".($turnosPartidosTotal>0?$turnosPartidosTotal:'—')."</td><td></td>
</tr>";

$complejidadMap=['1'=>['label'=>'1 — Muy sencilla','maxCub'=>40],'2'=>['label'=>'2 — Sencilla-Media','maxCub'=>35],'3'=>['label'=>'3 — Media','maxCub'=>25],'4'=>['label'=>'4 — Alta','maxCub'=>18],'5'=>['label'=>'5 — Muy alta','maxCub'=>12]];
$complejidadInfo=$complejidadMap[$e['nivel_complejidad']??'1']??$complejidadMap['1'];
$complejidadLabel=$complejidadInfo['label'];
$maxCubBase=$complejidadInfo['maxCub'];
// Ajuste por productividad
$ajusteProd=1.0;
// Solo ajustar al alza cuando productividad real supera la prevista
if($prodReal>0&&$prodPrevista>0){if($diffProd>20)$ajusteProd=1.20;elseif($diffProd>10)$ajusteProd=1.10;}
$maxCubAjustado=$maxCubBase*$ajusteProd;
// Sugerencia de staff
// Usar cubiertos totales del día (no por servicio) porque el mismo equipo cubre todos los servicios
$cubiertosServicioCalc=(int)$e['cubiertos_previstos_dia'];
// Staff operativo: cocineros necesarios trabajando cada día
$staffOperativoCocina=$maxCubAjustado>0?ceil($cubiertosServicioCalc/$maxCubAjustado):0;
// Factor de cobertura: plantilla necesaria para cubrir descansos/vacaciones
$factorCobertura=$diasEfectivos>0?$diasAperturaAnio/$diasEfectivos:1;
// Límite por ratio coste laboral ≤ 35% de facturación real
$RATIO_MAX_LABORAL=0.35;
$costeMedioPersonaDia=$staffTotal>0&&$costeTotalDia>0?$costeTotalDia/$staffTotal:0;
$staffMaxPorRatio=$costeMedioPersonaDia>0&&$facRealDia>0?floor(($facRealDia*$RATIO_MAX_LABORAL)/$costeMedioPersonaDia):0;
$staffOperativoFinal=$staffMaxPorRatio>0?min($staffOperativoCocina,$staffMaxPorRatio):$staffOperativoCocina;
$staffSugeridoCocina=ceil($staffOperativoFinal*$factorCobertura);
$staffSugeridoKP=max(1,ceil($staffSugeridoCocina*0.25));
$ratioCosteLaboralReal=$facRealDia>0?($costeTotalDia/$facRealDia)*100:0;
// Turno partido
$turnosPartidosTotal=array_sum(array_column($detalle,'n_turnos_partidos'));
// Dificultad desde fichas
$fichas=Database::all("SELECT ft.complexity_points FROM carta_fichas cf JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id WHERE cf.carta_id=? AND cf.is_active=1 AND ft.complexity_points>0",[$cartaId]);
$dificultadFichas=count($fichas)>0?array_sum(array_column($fichas,'complexity_points'))/count($fichas):null;
// Temporada
// (temporada ya cargada arriba)
$fechaHoy=date('d/m/Y');

header('Content-Type: text/html; charset=UTF-8');
echo "<!DOCTYPE html><html><head><meta charset='UTF-8'>
<title>Informe Staff — ".xe2($carta['name'])."</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');

*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:24px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:14px;margin-bottom:20px;}
.logos{display:flex;align-items:center;gap:16px;}
.logos img{height:40px;object-fit:contain;}
.title-block{text-align:right;}
.title-block h1{font-size:18px;font-weight:700;color:#1a1a1a;}
.title-block p{font-size:10px;color:#666;margin-top:2px;}
.recomendacion{background:".xe2($recColor).";color:#fff;border-radius:10px;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;}
.recomendacion h2{font-size:16px;font-weight:700;letter-spacing:1px;}
.recomendacion p{font-size:10px;opacity:0.9;margin-top:3px;}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:18px;}
.kpi{background:#f5f0eb;border-radius:8px;padding:10px;text-align:center;}
.kpi .val{font-size:18px;font-weight:700;color:#1a1a1a;}
.kpi .lbl{font-size:9px;color:#666;text-transform:uppercase;letter-spacing:0.5px;margin-top:2px;}
.section{margin-bottom:18px;}
.section-title{font-size:11px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.8px;border-bottom:1px solid #eee;padding-bottom:4px;margin-bottom:10px;}
.params{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:12px;}
.param{background:#fafafa;border:1px solid #eee;border-radius:6px;padding:7px 10px;}
.param .lbl{font-size:9px;color:#888;text-transform:uppercase;}
.param .val{font-size:12px;font-weight:600;color:#1a1a1a;margin-top:1px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:5px 8px;text-align:left;font-size:9px;text-transform:uppercase;letter-spacing:0.3px;}
td{padding:4px 8px;border-bottom:1px solid #f0f0f0;}
tr:nth-child(even) td{background:#fafafa;}
.prod-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px;}
.prod-card{border-radius:8px;padding:12px;text-align:center;}
.prod-card .val{font-size:20px;font-weight:700;}
.prod-card .lbl{font-size:9px;color:#666;margin-top:2px;}
.ausencias{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px;}
.aus-item{background:#f5f0eb;border-radius:6px;padding:6px;text-align:center;}
.footer{margin-top:24px;border-top:1px solid #eee;padding-top:10px;display:flex;justify-content:space-between;align-items:center;}
.footer img{height:28px;object-fit:contain;opacity:0.7;}
.footer p{font-size:9px;color:#aaa;}
@media print{body{padding:10px;}@page{margin:1cm;}}
</style></head><body>

<div class='header'>
  <div class='logos'>
    <img src='$logoSymbio' onerror=\"this.style.display='none'\">
    ".($restaurantLogo?"<img src='".xe2($restaurantLogo)."' onerror=\"this.style.display='none'\">":"")."
  </div>
  <div class='title-block'>
    <h1>INFORME DE STAFF DE COCINA</h1>
    <p>".xe2($carta['name'])." — ".xe2($carta['season']??'')." ".xe2($carta['year']??'')."</p>
    ".($restaurantName?"<p style='font-weight:600'>".xe2($restaurantName)."</p>":'')."
    ".($restaurantAddr?"<p>".xe2($restaurantAddr)."</p>":'')."
    <p>Generado: {$fechaHoy}</p>
  </div>
</div>

<div class='recomendacion'>
  <div>
    <h2>⚑ {$recomendacion}</h2>
    <p>Basado en el análisis de productividad y ratio de cubiertos por persona</p>
  </div>
  ".($prodReal>0?"<div style='text-align:right'><p style='font-size:13px;font-weight:700'>Prod. real: ".f2($prodReal)." €/persona</p><p>vs prevista: ".f2($prodPrevista)." €/persona (".($diffProd>0?'+':'').f1($diffProd)."%)</p></div>":'')."
</div>

<div class='kpis'>
  <div class='kpi'><div class='val'>{$staffCocina}</div><div class='lbl'>Staff cocina</div></div>
  <div class='kpi'><div class='val'>{$kpTotal}</div><div class='lbl'>Kitchen Porter</div></div>
  <div class='kpi'><div class='val'>".round($serviciosAnio)."</div><div class='lbl'>Servicios/".($esTemporada&&$diasTemporada?'temporada':'año')."</div></div>
  <div class='kpi'><div class='val'>".round($cubiertosServicio)."</div><div class='lbl'>Cubiertos/servicio</div></div>
  <div class='kpi'><div class='val'>".round($diasEfectivos)."</div><div class='lbl'>Días efectivos/período</div></div>
  <div class='kpi'><div class='val'>".f1($ratioOnOff*100)."%</div><div class='lbl'>Ratio ON/OFF</div></div>
  <div class='kpi'><div class='val'>".f2($costeTotalDia)." €</div><div class='lbl'>Coste laboral/día</div></div>
  <div class='kpi'><div class='val'>".f2($costeLaboralCubierto)." €</div><div class='lbl'>Coste/cubierto</div></div>
</div>

<div class='section'>
  <div class='section-title'>Configuración del servicio</div>
  ".($esTemporada&&$fechaApertura&&$fechaCierre?"<div style='background:#fffbf0;border:1px solid #f39c12;border-radius:6px;padding:8px 12px;margin-bottom:8px;font-size:10px;color:#854d0e;'><strong>🗓 Restaurante de temporada:</strong> ".date('d/m/Y',strtotime($fechaApertura))." → ".date('d/m/Y',strtotime($fechaCierre))." · <strong>{$diasTemporada} días abierto</strong></div>":'')."
  <div class='params'>
    <div class='param'><div class='lbl'>Días apertura/semana</div><div class='val'>".(int)$e['dias_apertura_semana']." días</div></div>
    <div class='param'><div class='lbl'>Servicios/día</div><div class='val'>".(int)$e['n_servicios_dia']." servicios</div></div>
    <div class='param'><div class='lbl'>Cubiertos previstos/día</div><div class='val'>".(int)$e['cubiertos_previstos_dia']." cubiertos</div></div>
    <div class='param'><div class='lbl'>Nº partidas cocina</div><div class='val'>".(int)$e['n_partidas']." partidas</div></div>
    <div class='param'><div class='lbl'>Complejidad carta</div><div class='val'>".xe2($complejidadLabel).($dificultadFichas?" <span style='color:#c0392b;font-size:9px'>(fichas: ".number_format($dificultadFichas,1,',','.').")</span>":'')."</div></div>
    <div class='param'><div class='lbl'>Máx. cubiertos/cocinero/servicio</div><div class='val'>".(int)$maxCubBase." base → ".number_format($maxCubAjustado,1,',','.')." ajustado</div></div>
    <div class='param'><div class='lbl'>Ratio objetivo cubiertos/persona</div><div class='val'>".f1($e['ratio_staff_cubiertos'])."</div></div>
    <div class='param'><div class='lbl'>Cocineros a turno partido</div><div class='val'>".(int)($e['turnos_partidos']??0)." personas</div></div>
    <div class='param'><div class='lbl'>Kitchen Porter configurados</div><div class='val'>".(int)($e['kitchen_porter']??0)." personas</div></div>
    <div class='param'><div class='lbl'>Facturación prevista/día</div><div class='val'>".f2($e['facturacion_prevista_dia'])." €</div></div>
    <div class='param'><div class='lbl'>Facturación real/día</div><div class='val'>".f2($facRealDia)." €</div></div>
    <div class='param'><div class='lbl'>Días apertura/año</div><div class='val'>".round($diasAperturaAnio)." días</div></div>
  </div>

  <!-- Recuadro sugerencia de staff -->
  <div style='background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:12px;margin-top:10px;'>
    <div style='font-size:10px;font-weight:700;color:#1e40af;margin-bottom:8px;'>💡 Sugerencia de staff según complejidad y productividad</div>
    <div style='display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-bottom:8px;'>
      <div style='background:#fff;border:1px solid #dbeafe;border-radius:6px;padding:8px;text-align:center;'>
        <div style='font-size:9px;color:#888;'>Complejidad</div>
        <div style='font-size:16px;font-weight:700;color:#1e40af;'>{$complejidadInfo['maxCub']} cub/coc.</div>
        <div style='font-size:9px;color:#888;'>base por día</div>
      </div>
      <div style='background:#fff;border:1px solid #dbeafe;border-radius:6px;padding:8px;text-align:center;'>
        <div style='font-size:9px;color:#888;'>Ajustado por prod.</div>
        <div style='font-size:16px;font-weight:700;color:#1e40af;'>".number_format($maxCubAjustado,1,',','.')."</div>
        <div style='font-size:9px;color:#888;'>".($ajusteProd!=1?"×".number_format($ajusteProd,2,',','.')." (prod.)":"sin ajuste")."</div>
      </div>
      <div style='background:#fff;border:1px solid #dbeafe;border-radius:6px;padding:8px;text-align:center;'>
        <div style='font-size:9px;color:#888;'>Operativos/día (complejidad)</div>
        <div style='font-size:16px;font-weight:700;color:#166534;'>{$staffOperativoCocina}</div>
        <div style='font-size:9px;color:#888;'>".round($cubiertosServicioCalc)." cub ÷ ".number_format($maxCubAjustado,0,',','.')."</div>
      </div>
      <div style='background:".($staffMaxPorRatio>0&&$staffMaxPorRatio<$staffOperativoCocina?'#fffbeb':'#fff')."';border:1px solid ".($staffMaxPorRatio>0&&$staffMaxPorRatio<$staffOperativoCocina?'#fcd34d':'#dbeafe')."';border-radius:6px;padding:8px;text-align:center;'>
        <div style='font-size:9px;color:#888;'>Límite ratio 35% fact.</div>
        <div style='font-size:16px;font-weight:700;color:".($staffMaxPorRatio>0&&$staffMaxPorRatio<$staffOperativoCocina?'#b45309':'#166534')."';'>".($staffMaxPorRatio>0?$staffMaxPorRatio:'—')."</div>
        <div style='font-size:9px;color:#888;'>".($ratioCosteLaboralReal>0?"actual: ".f1($ratioCosteLaboralReal)."%":"sin fact. real")."</div>
      </div>
      <div style='background:#fff;border:1px solid #dbeafe;border-radius:6px;padding:8px;text-align:center;'>
        <div style='font-size:9px;color:#888;'>Plantilla sugerida</div>
        <div style='font-size:16px;font-weight:700;color:#166534;'>{$staffSugeridoCocina}</div>
        <div style='font-size:9px;color:#888;'>×".number_format($factorCobertura,2,',','.')." cobertura descansos</div>
      </div>
      <div style='background:#fff;border:1px solid #dbeafe;border-radius:6px;padding:8px;text-align:center;'>
        <div style='font-size:9px;color:#888;'>Kitchen Porter sugeridos</div>
        <div style='font-size:16px;font-weight:700;color:#c2410c;'>{$staffSugeridoKP}</div>
        <div style='font-size:9px;color:#888;'>≈1 por cada 4 cocineros</div>
      </div>
    </div>
    ".($ajusteProd!=1?"<p style='font-size:9px;color:#1e40af;'>ℹ El ratio se ha ajustado ".($ajusteProd>1?'al alza':'a la baja')." un ".abs(round(($ajusteProd-1)*100))."% por productividad ".($ajusteProd>1?'superior':'inferior')." a la prevista.</p>":'')."
  </div>
</div>

<div class='section'>
  <div class='section-title'>Parámetros laborales</div>
  <div class='params'>
    <div class='param'>
      <div class='lbl'>Vacaciones/año</div>
      <div class='val'>".(int)$e['dias_vacaciones']." días".($vacacionesPagadas?" <span style='color:#f39c12;font-size:9px'>(pagadas)</span>":'')."</div>
    </div>
    <div class='param'><div class='lbl'>Festivos/año</div><div class='val'>".(int)$e['dias_festivos']." días</div></div>
    <div class='param'><div class='lbl'>Días libres/".($esTemporada&&$diasTemporada?'período':'semana')."</div><div class='val'>".f1($diasLibresAnio)." días".($esTemporada&&$diasTemporada?" <span style='color:#f39c12;font-size:9px'>(ajustado temporada)</span>":'')."</div></div>
    <div class='param'><div class='lbl'>Absentismo</div><div class='val'>".(float)$e['absentismo']." días/empleado</div></div>
    <div class='param'><div class='lbl'>Días laborables/período</div><div class='val'>".round($diasLaborables)." días</div></div>
    <div class='param'><div class='lbl'>Días efectivos/período</div><div class='val'>".round($diasEfectivos)." días</div></div>
    ".($turnosPartidosTotal>0?"<div class='param'><div class='lbl'>Personas turno partido</div><div class='val'>{$turnosPartidosTotal} personas</div></div>":'')."
    ".($vacacionesPagadas?"<div class='param' style='background:#fffbf0;border-color:#f39c12'><div class='lbl' style='color:#854d0e'>Vacaciones pagadas</div><div class='val' style='color:#854d0e'>Sí — coste adicional incluido</div></div>":'')."
  </div>
  <div class='ausencias'>
    <div class='aus-item'><div style='font-size:9px;color:#888'>Días libres/período</div><div style='font-weight:700;font-size:14px'>".f1($diasLibresAnio)."</div></div>
    <div class='aus-item'><div style='font-size:9px;color:#888'>Total ausencias</div><div style='font-weight:700;font-size:14px;color:#c0392b'>".f1($totalAusencias)."</div></div>
    <div class='aus-item'><div style='font-size:9px;color:#888'>Días laborables</div><div style='font-weight:700;font-size:14px'>".f1($diasLaborables)."</div></div>
    <div class='aus-item'><div style='font-size:9px;color:#888'>Días apertura/".($esTemporada&&$diasTemporada?'temporada':'año')."</div><div style='font-weight:700;font-size:14px;".($esTemporada&&$diasTemporada?'color:#f39c12':'')."'>".round($diasAperturaAnio)."</div></div>
  </div>
</div>

<div class='section'>
  <div class='section-title'>Estructura de personal y costes</div>
  <table>
    <thead><tr>
      <th>Posición</th><th style='text-align:center'>Cant.</th>
      <th style='text-align:right'>Salario bruto/mes</th>
      <th style='text-align:center'>% CL</th>
      <th style='text-align:right'>Costes lab./mes</th>
      <th style='text-align:right'>Coste total/mes</th>
      <th style='text-align:center'>T.Partido</th>
      <th>Contrato</th>
    </tr></thead>
    <tbody>{$detalleRows}</tbody>
  </table>
  <!-- Resumen costes -->
  <div style='display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px;'>
    <div style='background:#fdecea;border-radius:8px;padding:10px;text-align:center;'>
      <div style='font-size:9px;color:#888;text-transform:uppercase;'>Coste total/mes</div>
      <div style='font-size:16px;font-weight:700;color:#c0392b;margin-top:2px;'>".f2($costeTotalMes)." €</div>
    </div>
    <div style='background:#fff3e0;border-radius:8px;padding:10px;text-align:center;'>
      <div style='font-size:9px;color:#888;text-transform:uppercase;'>Coste total/año</div>
      <div style='font-size:16px;font-weight:700;color:#e67e22;margin-top:2px;'>".f2($costeTotalMes*12)." €</div>
    </div>
    <div style='background:#fffde7;border-radius:8px;padding:10px;text-align:center;'>
      <div style='font-size:9px;color:#888;text-transform:uppercase;'>Coste laboral/día</div>
      <div style='font-size:16px;font-weight:700;color:#f39c12;margin-top:2px;'>".f2($costeTotalDia)." €</div>
    </div>
    <div style='background:#eff6ff;border-radius:8px;padding:10px;text-align:center;'>
      <div style='font-size:9px;color:#888;text-transform:uppercase;'>% s/facturación prevista</div>
      <div style='font-size:16px;font-weight:700;color:#2980b9;margin-top:2px;'>".f1($ratioCostesLab)."%</div>
    </div>
  </div>
</div>

<div class='section'>
  <div class='section-title'>Análisis de productividad</div>
  <div class='prod-grid'>
    <div class='prod-card' style='background:#f5f0eb'>
      <div class='val'>".f2($prodPrevista)." €</div>
      <div class='lbl'>Productividad prevista/persona/día</div>
    </div>
    <div class='prod-card' style='background:".($prodReal>0?($diffProd>=0?'#e8f5e9':'#fdecea'):'#f5f0eb')."'>
      <div class='val' style='color:".($prodReal>0?($diffProd>=0?'#27ae60':'#c0392b'):'#aaa')."'>".($prodReal>0?f2($prodReal).' €':'—')."</div>
      <div class='lbl'>Productividad real/persona/día</div>
    </div>
    <div class='prod-card' style='background:".($prodReal>0?($diffProd>=0?'#e8f5e9':'#fdecea'):'#f5f0eb')."'>
      <div class='val' style='color:".($prodReal>0?($diffProd>=0?'#27ae60':'#c0392b'):'#aaa')."'>".($prodReal>0?(($diffProd>0?'+':'').f1($diffProd).'%'):'—')."</div>
      <div class='lbl'>Desviación vs previsto</div>
    </div>
  </div>
</div>

".($e['notas']?"<div class='section'><div class='section-title'>Notas del asesor</div><div style='background:#fffbf0;border-left:3px solid #f39c12;padding:10px 14px;border-radius:0 8px 8px 0;font-size:10px;line-height:1.7;white-space:pre-wrap'>".xe2($e['notas'])."</div></div>":'')."

<div class='footer'>
  <img src='$logoSymbio' onerror=\"this.style.display='none'\">
  <p>SYMBIO by CookinUp — Informe generado el {$fechaHoy}</p>
</div>

<script>window.onload=()=>window.print()</script>
</body></html>";
