<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);$isSA=$user['role']==='superadmin';
$cartaId=(int)($_GET['carta_id']??0);$revId=(int)($_GET['revision_id']??0);
if(!$cartaId||!$revId)Response::error('Parámetros requeridos',400);

$carta=$isSA?Database::get('SELECT * FROM cartas WHERE id=? AND is_active=1',[$cartaId]):Database::get('SELECT * FROM cartas WHERE id=? AND client_id=? AND is_active=1',[$cartaId,$clientId]);
if(!$carta)Response::notFound('Carta no encontrada');

$rev=Database::get('SELECT * FROM carta_staff_revisiones WHERE id=? AND carta_id=?',[$revId,$cartaId]);
if(!$rev)Response::notFound('Revisión no encontrada');

$estructura=Database::get('SELECT * FROM carta_staff_estructura WHERE carta_id=? ORDER BY id DESC LIMIT 1',[$cartaId]);
$todasRevisiones=Database::all('SELECT * FROM carta_staff_revisiones WHERE carta_id=? ORDER BY mes_anio ASC',[$cartaId]);

// Logos
$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$restaurantLogo='';$restaurantName='';$restaurantAddr='';
if(!empty($carta['restaurant_id'])){
    $rest=Database::get('SELECT name,logo_url,address,city FROM restaurants WHERE id=?',[$carta['restaurant_id']]);
    if($rest){$restaurantName=$rest['name']??'';$restaurantLogo=$rest['logo_url']??'';$restaurantAddr=trim(($rest['address']??'').' '.($rest['city']??''));}
}
if(!$restaurantLogo&&$clientId){
    $rest2=Database::get('SELECT name,logo_url FROM restaurants WHERE client_id=? AND is_active=1 LIMIT 1',[$clientId]);
    if($rest2){$restaurantName=$restaurantName?:($rest2['name']??'');$restaurantLogo=$restaurantLogo?:($rest2['logo_url']??'');}
}

function f2r($v){return number_format((float)$v,2,',','.');}
function f1r($v){return number_format((float)$v,1,',','.');}
function xer($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}

// Datos reales de la revisión
$staffReal=(int)$rev['staff_cocina_real']+(int)$rev['kp_real'];
$cubiertosReales=(float)$rev['cubiertos_reales_dia'];
$facturacionReal=(float)$rev['facturacion_real_dia'];
$prodReal=(float)$rev['productividad_real'];
$costeLaboralDia=(float)$rev['coste_laboral_dia'];
$costeLaboralCubierto=(float)$rev['coste_laboral_cubierto'];
$ratioCostesLab=(float)$rev['ratio_costes_lab'];

// Datos de configuración del período (del formulario o fallback a estructura)
$facturacionPrevistaRef=(float)($rev['facturacion_prevista_dia_config']??0)>0
    ?(float)$rev['facturacion_prevista_dia_config']
    :($estructura?(float)$estructura['facturacion_prevista_dia']:0);
$cubiertosPrevistos=(int)($rev['cubiertos_previstos_dia_config']??0)>0
    ?(int)$rev['cubiertos_previstos_dia_config']
    :($estructura?(int)$estructura['cubiertos_previstos_dia']:0);
$nivelComplejidad=(int)($rev['nivel_complejidad']??0)>0
    ?(int)$rev['nivel_complejidad']
    :($estructura?(int)($estructura['nivel_complejidad']??1):1);
$diasAperturaSemana=(int)($rev['dias_apertura_semana']??0)>0?(int)$rev['dias_apertura_semana']:($estructura?(int)$estructura['dias_apertura_semana']:7);
$nServiciosDia=(int)($rev['n_servicios_dia']??0)>0?(int)$rev['n_servicios_dia']:($estructura?(int)$estructura['n_servicios_dia']:2);

// Calcular staff sugerido
$staffSugeridoCocina=(int)$rev['staff_sugerido_cocina'];
$staffSugeridoKP=(int)$rev['staff_sugerido_kp'];
if($staffSugeridoCocina==0){
    $complejidadMap=['1'=>18,'2'=>25,'3'=>30,'4'=>18,'5'=>12];
    $maxCubBase=$complejidadMap[(string)$nivelComplejidad]??18;
    $cubiertosCalc=$cubiertosPrevistos>0?$cubiertosPrevistos:$cubiertosReales;
    $ajusteProd=1;
    if($facturacionReal>0&&$facturacionPrevistaRef>0){
        $diffFact=(($facturacionReal/$facturacionPrevistaRef)-1)*100;
        if($diffFact>20)$ajusteProd=1.20;
        elseif($diffFact>10)$ajusteProd=1.10;
    }
    $maxCubAjustado=$maxCubBase*$ajusteProd;
    $staffOperativo=$maxCubAjustado>0?ceil($cubiertosCalc/$maxCubAjustado):0;
    $factorCobertura=1.41;
    $staffSugeridoCocina=ceil($staffOperativo*$factorCobertura);
    $staffSugeridoKP=max(1,ceil($staffSugeridoCocina*0.25));
}
$staffSugeridoTotal=$staffSugeridoCocina+$staffSugeridoKP;

// Productividad prevista = facturación prevista / staff sugerido
$prodPrevista=$staffSugeridoTotal>0&&$facturacionPrevistaRef>0?$facturacionPrevistaRef/$staffSugeridoTotal:0;
$diffProd=$prodPrevista>0?(($prodReal/$prodPrevista)-1)*100:0;

// Recomendación
$recColor='#27ae60';
$recomendacion=$rev['recomendacion']?:'MANTENER STAFF';
if($prodReal>0&&$prodPrevista>0){
    
}

$fechaHoy=date('d/m/Y');

header('Content-Type: text/html; charset=UTF-8');
echo "<!DOCTYPE html><html><head><meta charset='UTF-8'>
<title>Revisión Staff ".xer($rev['mes_anio'])." — ".xer($carta['name'])."</title>
<link rel='preconnect' href='https://fonts.googleapis.com'>
<link href='https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap' rel='stylesheet'>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:24px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:14px;margin-bottom:20px;}
.logos{display:flex;align-items:center;gap:16px;}
.logos img{height:40px;object-fit:contain;}
.title-block{text-align:right;}
.title-block h1{font-size:16px;font-weight:700;}
.title-block p{font-size:10px;color:#666;margin-top:2px;}
.recomendacion{background:".xer($recColor).";color:#fff;border-radius:10px;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;}
.recomendacion h2{font-size:16px;font-weight:700;letter-spacing:1px;}
.recomendacion p{font-size:10px;opacity:0.9;margin-top:3px;}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:18px;}
.kpi{background:#f5f0eb;border-radius:8px;padding:10px;text-align:center;}
.kpi .val{font-size:16px;font-weight:700;color:#1a1a1a;}
.kpi .lbl{font-size:9px;color:#666;text-transform:uppercase;letter-spacing:0.5px;margin-top:2px;}
.section{margin-bottom:18px;}
.section-title{font-size:11px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.8px;border-bottom:1px solid #eee;padding-bottom:4px;margin-bottom:10px;}
.params{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:12px;}
.param{background:#fafafa;border:1px solid #eee;border-radius:6px;padding:7px 10px;}
.param .lbl{font-size:9px;color:#888;text-transform:uppercase;}
.param .val{font-size:12px;font-weight:600;color:#1a1a1a;margin-top:1px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:5px 8px;text-align:left;font-size:9px;text-transform:uppercase;}
td{padding:4px 8px;border-bottom:1px solid #f0f0f0;}
tr:nth-child(even) td{background:#fafafa;}
.prod-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px;}
.prod-card{border-radius:8px;padding:12px;text-align:center;}
.prod-card .val{font-size:18px;font-weight:700;}
.prod-card .lbl{font-size:9px;color:#666;margin-top:2px;}
.badge{display:inline-block;padding:2px 8px;border-radius:20px;font-size:9px;font-weight:700;}
.badge-green{background:#e8f5e9;color:#27ae60;}
.badge-red{background:#fdecea;color:#c0392b;}
.badge-blue{background:#eff6ff;color:#2980b9;}
.footer{margin-top:24px;border-top:1px solid #eee;padding-top:10px;display:flex;justify-content:space-between;align-items:center;}
.footer img{height:24px;opacity:0.6;}
.footer p{font-size:9px;color:#aaa;}
@media print{body{padding:10px;}@page{margin:1cm;}}
</style></head><body>

<div class='header'>
  <div class='logos'>
    ".($restaurantLogo?"<img src='".xer($restaurantLogo)."' onerror=\"this.style.display='none'\">":"")."
    <img src='$logoSymbio' onerror=\"this.style.display='none'\">
  </div>
  <div class='title-block'>
    <h1>REVISIÓN PERIÓDICA DE STAFF</h1>
    <p>".xer($carta['name'])." — Período: <strong>".xer($rev['mes_anio'])."</strong></p>
    ".($restaurantName?"<p style='font-weight:600'>".xer($restaurantName)."</p>":'')."
    ".($restaurantAddr?"<p>".xer($restaurantAddr)."</p>":'')."
    <p>Generado: $fechaHoy</p>
  </div>
</div>

<div class='recomendacion'>
  <div>
    <h2>⚑ ".xer($recomendacion)."</h2>
    <p>Análisis de productividad y costes — Período ".xer($rev['mes_anio'])."</p>
  </div>
  ".($prodReal>0?"<div style='text-align:right'><p style='font-size:13px;font-weight:700'>Prod. real: ".f2r($prodReal)." €/persona (staff real: ".xer($staffReal).")</p>".($prodPrevista>0?"<p>vs prevista: ".f2r($prodPrevista)." €/persona (staff sugerido: ".xer($staffSugeridoTotal).") (".($diffProd>0?'+':'').f1r($diffProd)."%)</p>":'')."</div>":'')."
</div>

<!-- KPIs: 2 filas de 4 -->
<div class='kpis'>
  <div class='kpi'><div class='val'>".xer($rev['staff_cocina_real'])."</div><div class='lbl'>Cocineros reales</div></div>
  <div class='kpi'><div class='val'>".xer($rev['kp_real'])."</div><div class='lbl'>Kitchen Porter</div></div>
  <div class='kpi'><div class='val'>".f2r($cubiertosReales)."</div><div class='lbl'>Cubiertos reales/día</div></div>
  <div class='kpi'><div class='val'>".f2r($facturacionReal)." €</div><div class='lbl'>Facturación real/día</div></div>
  <div class='kpi'><div class='val'>".f2r($prodReal)." €</div><div class='lbl'>Productividad/persona</div></div>
  <div class='kpi'><div class='val'>".f2r($costeLaboralDia)." €</div><div class='lbl'>Coste laboral/día</div></div>
  <div class='kpi'><div class='val'>".f2r($costeLaboralCubierto)." €</div><div class='lbl'>Coste/cubierto</div></div>
  <div class='kpi'><div class='val' style='color:".($ratioCostesLab>35?'#c0392b':'#27ae60')."'>".f1r($ratioCostesLab)."%</div><div class='lbl'>% s/facturación</div></div>
</div>

".($facturacionPrevistaRef>0||$cubiertosPrevistos>0?"
<div class='section'>
  <div class='section-title'>Configuración del servicio en este período</div>
  <div class='params'>
    ".($diasAperturaSemana?"<div class='param'><div class='lbl'>Días apertura/semana</div><div class='val'>".xer($diasAperturaSemana)." días</div></div>":'')."
    ".($nServiciosDia?"<div class='param'><div class='lbl'>Servicios/día</div><div class='val'>".xer($nServiciosDia)." servicios</div></div>":'')."
    ".($cubiertosPrevistos?"<div class='param'><div class='lbl'>Cubiertos previstos/día</div><div class='val'>".xer($cubiertosPrevistos)." cubiertos</div></div>":'')."
    ".($nivelComplejidad?"<div class='param'><div class='lbl'>Complejidad carta</div><div class='val'>".xer($nivelComplejidad)."/5</div></div>":'')."
    ".($facturacionPrevistaRef?"<div class='param'><div class='lbl'>Facturación prevista/día</div><div class='val'>".f2r($facturacionPrevistaRef)." €</div></div>":'')."
    ".($prodPrevista?"<div class='param'><div class='lbl'>Productividad prevista/persona</div><div class='val'>".f2r($prodPrevista)." €</div></div>":'')."
  </div>
</div>
":"")."

<div class='section'>
  <div class='section-title'>Datos del período vs sugerencia</div>
  <div class='params'>
    <div class='param'><div class='lbl'>Cubiertos reales/día</div><div class='val'>".f2r($cubiertosReales)."</div></div>
    <div class='param'><div class='lbl'>Facturación real/día</div><div class='val'>".f2r($facturacionReal)." €</div></div>
    <div class='param'><div class='lbl'>Cocineros reales</div><div class='val'>".xer($rev['staff_cocina_real'])."</div></div>
    <div class='param'><div class='lbl'>Kitchen Porter</div><div class='val'>".xer($rev['kp_real'])."</div></div>
    <div class='param'><div class='lbl'>Staff sugerido (plantilla)</div><div class='val'>".xer($staffSugeridoCocina)." cocineros + ".xer($staffSugeridoKP)." KP</div></div>
    <div class='param'><div class='lbl'>Diferencia vs sugerido</div>
      <div class='val' style='color:".((int)$rev['staff_cocina_real']==$staffSugeridoCocina?'#27ae60':((int)$rev['staff_cocina_real']<$staffSugeridoCocina?'#c0392b':'#f39c12'))."'>
        ".((int)$rev['staff_cocina_real']>=$staffSugeridoCocina?'+':'').((int)$rev['staff_cocina_real']-$staffSugeridoCocina)." cocineros
      </div>
    </div>
  </div>
</div>

<div class='section'>
  <div class='section-title'>Sugerencia de staff en este período</div>
  <div style='background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:12px;'>
    <div style='display:grid;grid-template-columns:repeat(6,1fr);gap:8px;'>
      <div style='background:#fff;border:1px solid #dbeafe;border-radius:6px;padding:8px;text-align:center;'>
        <div style='font-size:9px;color:#888;'>Complejidad</div>
        <div style='font-size:14px;font-weight:700;color:#1e40af;'>".xer($nivelComplejidad)."/5</div>
        <div style='font-size:9px;color:#888;'>nivel carta</div>
      </div>
      <div style='background:#fff;border:1px solid #dbeafe;border-radius:6px;padding:8px;text-align:center;'>
        <div style='font-size:9px;color:#888;'>KP sugeridos</div>
        <div style='font-size:14px;font-weight:700;color:#c2410c;'>".xer($staffSugeridoKP)."</div>
        <div style='font-size:9px;color:#888;'>≈1 por cada 4 coc.</div>
      </div>
      <div style='background:".((int)$rev['staff_cocina_real']==$staffSugeridoCocina?'#e8f5e9':((int)$rev['staff_cocina_real']<$staffSugeridoCocina?'#fdecea':'#fffbf0'))."';border:1px solid #dbeafe;border-radius:6px;padding:8px;text-align:center;'>
        <div style='font-size:9px;color:#888;'>Cocineros reales</div>
        <div style='font-size:14px;font-weight:700;color:".((int)$rev['staff_cocina_real']==$staffSugeridoCocina?'#27ae60':((int)$rev['staff_cocina_real']<$staffSugeridoCocina?'#c0392b':'#f39c12'))."';'>".xer($rev['staff_cocina_real'])."</div>
        <div style='font-size:9px;color:#888;'>vs ".xer($staffSugeridoCocina)." sugeridos</div>
      </div>
      <div style='background:#fff;border:1px solid #dbeafe;border-radius:6px;padding:8px;text-align:center;'>
        <div style='font-size:9px;color:#888;'>Diferencia</div>
        <div style='font-size:14px;font-weight:700;color:".((int)$rev['staff_cocina_real']==$staffSugeridoCocina?'#27ae60':((int)$rev['staff_cocina_real']<$staffSugeridoCocina?'#c0392b':'#f39c12'))."';'>".((int)$rev['staff_cocina_real']>=$staffSugeridoCocina?'+':'').((int)$rev['staff_cocina_real']-$staffSugeridoCocina)."</div>
        <div style='font-size:9px;color:#888;'>".((int)$rev['staff_cocina_real']==$staffSugeridoCocina?'✓ Correcto':((int)$rev['staff_cocina_real']<$staffSugeridoCocina?'⚠ Faltan':'ℹ Por encima'))."</div>
      </div>
      <div style='background:#fff;border:1px solid #dbeafe;border-radius:6px;padding:8px;text-align:center;'>
        <div style='font-size:9px;color:#888;'>Coste laboral/día</div>
        <div style='font-size:14px;font-weight:700;color:#1a1a1a;'>".f2r($costeLaboralDia)." €</div>
        <div style='font-size:9px;color:#888;'>".f1r($ratioCostesLab)."% s/fact.</div>
      </div>
      <div style='background:".($ratioCostesLab>35?'#fdecea':'#e8f5e9')."';border:1px solid #dbeafe;border-radius:6px;padding:8px;text-align:center;'>
        <div style='font-size:9px;color:#888;'>Ratio coste laboral</div>
        <div style='font-size:14px;font-weight:700;color:".($ratioCostesLab>35?'#c0392b':'#27ae60')."';'>".f1r($ratioCostesLab)."%</div>
        <div style='font-size:9px;color:#888;'>".($ratioCostesLab>35?'⚠ Supera 35%':'✓ Dentro del 35%')."</div>
      </div>
    </div>
  </div>
</div>

<div class='section'>
  <div class='section-title'>Análisis de productividad</div>
  <div class='prod-grid'>
    <div class='prod-card' style='background:#f5f0eb'>
      <div class='val'>".($prodPrevista>0?f2r($prodPrevista).' €':'—')."</div>
      <div class='lbl'>Productividad prevista/persona/día<br><small style='color:#aaa'>(fact. prevista / staff sugerido)</small></div>
    </div>
    <div class='prod-card' style='background:".($prodReal>0?($diffProd>=0?'#e8f5e9':'#fdecea'):'#f5f0eb')."'>
      <div class='val' style='color:".($prodReal>0?($diffProd>=0?'#27ae60':'#c0392b'):'#aaa')."'>".($prodReal>0?f2r($prodReal).' €':'—')."</div>
      <div class='lbl'>Productividad real/persona/día<br><small style='color:#aaa'>(fact. real / staff real)</small></div>
    </div>
    <div class='prod-card' style='background:".($prodReal>0?($diffProd>=0?'#e8f5e9':'#fdecea'):'#f5f0eb')."'>
      <div class='val' style='color:".($prodReal>0?($diffProd>=0?'#27ae60':'#c0392b'):'#aaa')."'>".($prodReal>0?(($diffProd>0?'+':'').f1r($diffProd).'%'):'—')."</div>
      <div class='lbl'>Desviación vs previsto</div>
    </div>
  </div>
</div>";

if(count($todasRevisiones)>0){
    echo "<div class='section'>
  <div class='section-title'>Evolución histórica de revisiones</div>
  <table>
    <thead><tr>
      <th>Mes</th><th style='text-align:center'>Cub/día</th><th style='text-align:right'>Fact/día</th>
      <th style='text-align:center'>Cocina</th><th style='text-align:center'>KP</th>
      <th style='text-align:right'>Prod. real</th><th style='text-align:right'>Coste/día</th>
      <th style='text-align:right'>% Fact.</th><th style='text-align:center'>Recomendación</th>
    </tr></thead>
    <tbody>";
    foreach($todasRevisiones as $r){
        $isActual=$r['id']==$revId;
        $rowStyle=$isActual?"style='background:#fffbf0;font-weight:700;border-left:3px solid #c0392b;'":'';
        $rec=$r['recomendacion']?:'MANTENER STAFF';
        $badgeClass=$rec==='MANTENER STAFF'?'badge-green':($rec==='AUMENTAR STAFF'?'badge-red':'badge-blue');
        echo "<tr $rowStyle>
          <td>".xer($r['mes_anio']).($isActual?" <span style='color:#c0392b;font-size:8px'>◄</span>":'')."</td>
          <td style='text-align:center'>".f2r($r['cubiertos_reales_dia'])."</td>
          <td style='text-align:right'>".f2r($r['facturacion_real_dia'])." €</td>
          <td style='text-align:center;font-weight:700'>".xer($r['staff_cocina_real'])."</td>
          <td style='text-align:center'>".xer($r['kp_real'])."</td>
          <td style='text-align:right'>".f2r($r['productividad_real'])." €/p</td>
          <td style='text-align:right'>".f2r($r['coste_laboral_dia'])." €</td>
          <td style='text-align:right'>".f1r($r['ratio_costes_lab'])."%</td>
          <td style='text-align:center'><span class='badge $badgeClass'>".xer($rec)."</span></td>
        </tr>";
    }
    echo "</tbody></table></div>";
}

if($rev['notas']){
    echo "<div class='section'>
  <div class='section-title'>Notas del período</div>
  <div style='background:#fffbf0;border-left:3px solid #f39c12;padding:10px 14px;border-radius:0 8px 8px 0;font-size:10px;line-height:1.7;white-space:pre-wrap'>".xer($rev['notas'])."</div>
</div>";
}

echo "<div class='footer'>
  <img src='$logoSymbio' onerror=\"this.style.display='none'\">
  <p>SYMBIO by CookinUp — Revisión de staff ".xer($rev['mes_anio'])." — Generado el $fechaHoy</p>
</div>

<script>window.onload=()=>window.print()</script>
</body></html>";