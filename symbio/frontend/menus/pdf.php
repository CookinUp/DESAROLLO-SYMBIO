<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);$isSA=$user['role']==='superadmin';
$menuId=(int)($_GET['menu_id']??0);if(!$menuId)Response::error('ID de menu requerido',400);
$mode=getParam('mode','full');

$q="SELECT me.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.phone as restaurant_phone,bc.name as client_name,bc.logo_url as client_logo,bc.nif as client_nif,bc.address as client_address,bc.city as client_city,bc.postal_code as client_postal,bc.country as client_country,bc.phone as client_phone,bc.email as client_email,bc.website as client_website FROM menus_eventos me LEFT JOIN restaurants r ON me.restaurant_id=r.id LEFT JOIN business_clients bc ON me.business_client_id=bc.id WHERE me.id=? AND me.is_active=1";
$menu=$isSA?Database::get($q,[$menuId]):Database::get($q.' AND me.client_id=?',[$menuId,$clientId]);
if(!$menu)Response::notFound('Menu no encontrado');

$composicion=Database::all('SELECT mc.*,ft.name as ficha_name,ft.cost_per_portion,p.name as partida_name FROM menu_composicion mc JOIN fichas_tecnicas ft ON mc.ficha_id=ft.id LEFT JOIN partidas p ON ft.partida_id=p.id WHERE mc.menu_id=? ORDER BY mc.sort_order,p.name,ft.name',[$menuId]);
$copa=Database::get('SELECT * FROM menu_copa_bienvenida WHERE menu_id=? LIMIT 1',[$menuId]);

$costeComidaCopa=(float)($copa['coste_aperitivo']??0);
$costeBebidaCopa=(float)($copa['coste_bebida']??0);
$costeComidaMenu=0;
foreach($composicion as $c){$costeComidaMenu+=(float)($c['coste_pax']??0);}
$totalComida=$costeComidaCopa+$costeComidaMenu;
$asignBebidas=(float)($menu['asignacion_bebidas']??0);
$totalBebida=$costeBebidaCopa+$asignBebidas;
$pctComida=(float)($menu['coste_ingreso_comida']??21);
$pctBebida=(float)($menu['coste_ingreso_bebida']??50);
$precioComida=$pctComida>0?round($totalComida/($pctComida/100),2):0;
$precioBebida=$pctBebida>0?round($totalBebida/($pctBebida/100),2):0;
$ivaComida=(float)($menu['iva_alimentacion']??10);
$ivaBebida=(float)($menu['iva_bebidas']??21);
$pvpComida=round($precioComida*(1+$ivaComida/100),2);
$pvpBebida=round($precioBebida*(1+$ivaBebida/100),2);
$totalPvp=$pvpComida+$pvpBebida;
$descuento=(float)($menu['descuento']??0);
$pvpRecomendado=round($totalPvp*(1-$descuento/100),2);

function f2m($v){return number_format((float)$v,2,',','.');}
function xem($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$restaurantLogo=$menu['restaurant_logo']??'';
if($restaurantLogo&&!str_starts_with($restaurantLogo,'http'))$restaurantLogo='https://symbio.cookinup.es/uploads/'.$restaurantLogo;
$clientLogo=$menu['client_logo']??'';
if($clientLogo&&!str_starts_with($clientLogo,'http'))$clientLogo='https://symbio.cookinup.es/uploads/'.$clientLogo;

// Agrupar por partida
$porPartida=[];
foreach($composicion as $c){
    $partida=$c['partida_name']??'Sin partida';
    $porPartida[$partida][]=$c;
}

$fechaHoy=date('d/m/Y');
$fechaEvento=$menu['fecha_evento']?date('d/m/Y',strtotime($menu['fecha_evento'])):'—';
$modeLabel=$mode==='full'?'MENÚS EVENTOS Y REUNIONES':'MENÚS EVENTOS Y REUNIONES';

// Filas composición
$compRows='';
foreach($porPartida as $partida=>$platos){
    $compRows.='<tr><td colspan="4" style="background:#1a1a1a;color:#fff;font-weight:700;font-size:10px;text-transform:uppercase;padding:5px 10px;letter-spacing:0.5px">'.xem($partida).'</td></tr>';
    foreach($platos as $p){
        $compRows.='<tr><td style="padding:5px 10px">'.xem($p['ficha_name']).'</td>';
        $compRows.='<td style="text-align:center;padding:5px 8px">'.(int)$p['n_pax'].'</td>';
        if($mode==='full'){
            $compRows.='<td style="text-align:right;padding:5px 8px">'.f2m($p['coste_pax']).' &euro;</td>';
            $compRows.='<td style="text-align:right;padding:5px 8px;font-weight:600">'.f2m($p['coste']).' &euro;</td>';
        }else{
            $compRows.='<td colspan="2"></td>';
        }
        $compRows.='</tr>';
    }
}
if($mode==='full'){
    $compRows.='<tr style="background:#f5f0eb;font-weight:700;border-top:2px solid #1a1a1a"><td colspan="2" style="padding:5px 10px;text-align:right">COSTE COMIDA/PAX</td><td colspan="2" style="text-align:right;padding:5px 8px;color:#c0392b">'.f2m($costeComidaMenu).' &euro;</td></tr>';
}

// Copa
$copaHtml='';
if($copa&&((float)($copa['coste_bebida']??0)>0||(float)($copa['coste_aperitivo']??0)>0||$copa['bebida']||$copa['aperitivo_nombre'])){
    $copaHtml='<div class="section"><div class="section-title">Copa de Bienvenida</div><table><thead><tr><th>Bebida</th><th>Aperitivo</th>';
    if($mode==='full')$copaHtml.='<th style="text-align:right">Coste bebida</th><th style="text-align:right">Coste aperitivo</th>';
    $copaHtml.='</tr></thead><tbody><tr><td>'.xem($copa['bebida']??'—').'</td><td>'.xem($copa['aperitivo_nombre']??'—').'</td>';
    if($mode==='full')$copaHtml.='<td style="text-align:right">'.f2m($copa['coste_bebida']).' &euro;</td><td style="text-align:right">'.f2m($copa['coste_aperitivo']).' &euro;</td>';
    $copaHtml.='</tr></tbody></table></div>';
}

// Valoración
$valoracionHtml='';
if($mode==='full'){
    $valoracionHtml='<div class="section"><div class="section-title">Valoración del Menú</div>
    <div class="val-grid">
      <div class="val-box">
        <p class="val-title">Coste Comida</p>
        <div class="val-row"><span>Copa bienvenida</span><span>'.f2m($costeComidaCopa).' &euro;</span></div>
        <div class="val-row"><span>Menú</span><span>'.f2m($costeComidaMenu).' &euro;</span></div>
        <div class="val-row total"><span>Total comida</span><span>'.f2m($totalComida).' &euro;</span></div>
        <div class="val-detail"><span>Ratio food cost: '.(int)$pctComida.'%</span><span>Precio: '.f2m($precioComida).' &euro;</span></div>
        <div class="val-detail"><span>IVA: '.(int)$ivaComida.'%</span><span class="pvp">PVP comida: '.f2m($pvpComida).' &euro;</span></div>
      </div>
      <div class="val-box">
        <p class="val-title">Coste Bebida</p>
        <div class="val-row"><span>Copa bienvenida</span><span>'.f2m($costeBebidaCopa).' &euro;</span></div>
        <div class="val-row"><span>Asignación bebidas</span><span>'.f2m($asignBebidas).' &euro;</span></div>
        <div class="val-row total"><span>Total bebida</span><span>'.f2m($totalBebida).' &euro;</span></div>
        <div class="val-detail"><span>Ratio: '.(int)$pctBebida.'%</span><span>Precio: '.f2m($precioBebida).' &euro;</span></div>
        <div class="val-detail"><span>IVA: '.(int)$ivaBebida.'%</span><span class="pvp">PVP bebida: '.f2m($pvpBebida).' &euro;</span></div>
      </div>
    </div>
    <div class="totalizacion">
      <div><p class="lbl">Total PVP</p><p class="val-big">'.f2m($totalPvp).' &euro;</p></div>
      <div><p class="lbl">Descuento</p><p class="val-big">'.(int)$descuento.'%</p></div>
      <div class="pvp-rec"><p class="lbl">PVP Recomendado</p><p class="val-big-red">'.f2m($pvpRecomendado).' &euro;</p></div>
    </div></div>';
}

$notasHtml='';
if($menu['datos_adicionales']){
    $notasHtml='<div class="section"><div class="section-title">Datos Adicionales</div><div style="background:#fffbf0;border-left:3px solid #f39c12;padding:10px 14px;border-radius:0 8px 8px 0;font-size:10px;line-height:1.7;white-space:pre-wrap">'.xem($menu['datos_adicionales']).'</div></div>';
}

// Logos HTML
$logosHtml='<img src="'.$logoSymbio.'" style="height:36px;object-fit:contain" onerror="this.style.display=\'none\'">';
if($restaurantLogo)$logosHtml.=' <img src="'.xem($restaurantLogo).'" style="height:36px;object-fit:contain" onerror="this.style.display=\'none\'">';
if($clientLogo)$logosHtml.=' <img src="'.xem($clientLogo).'" style="height:36px;object-fit:contain" onerror="this.style.display=\'none\'">';

// Datos cliente
$clienteHtml='';
if($menu['client_name']){
    $clienteHtml='<strong>'.xem($menu['client_name']).'</strong><br>';
    if($menu['client_nif'])$clienteHtml.='NIF: '.xem($menu['client_nif']).'<br>';
    if($menu['client_address'])$clienteHtml.=xem($menu['client_address']).'<br>';
    if($menu['client_postal']||$menu['client_city'])$clienteHtml.=xem(trim(($menu['client_postal']??'').' '.($menu['client_city']??''))).'<br>';
    if($menu['client_phone'])$clienteHtml.=xem($menu['client_phone']).'<br>';
    if($menu['client_email'])$clienteHtml.=xem($menu['client_email']).'<br>';
    if($menu['client_website'])$clienteHtml.=xem($menu['client_website']);
}

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title><?=xem($menu['nombre_evento'])?></title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');

*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:20px;}
.header{border-bottom:3px solid #c0392b;padding-bottom:14px;margin-bottom:18px;display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start;}
.logos{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px;}
.title-block h1{font-size:13px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:1px;}
.title-block .ref{font-size:10px;color:#666;margin-top:3px;}
.title-block .evento{font-size:16px;font-weight:700;color:#1a1a1a;margin-top:3px;}
.client-block{background:#f5f0eb;border-radius:8px;padding:10px 14px;font-size:10px;line-height:1.7;}
.section{margin-bottom:18px;}
.section-title{font-size:11px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.8px;border-bottom:1px solid #eee;padding-bottom:4px;margin-bottom:8px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:5px 8px;text-align:left;font-size:9px;text-transform:uppercase;}
td{padding:4px 8px;border-bottom:1px solid #f0f0f0;}
tr:nth-child(even) td{background:#fafafa;}
.val-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;}
.val-box{background:#f9f9f9;border:1px solid #eee;border-radius:8px;padding:10px;}
.val-title{font-weight:700;font-size:10px;color:#c0392b;text-transform:uppercase;margin-bottom:6px;}
.val-row{display:flex;justify-content:space-between;padding:2px 0;font-size:10px;}
.val-row.total{border-top:1px solid #ddd;margin-top:4px;padding-top:4px;font-weight:700;}
.val-detail{display:flex;justify-content:space-between;padding:2px 0;font-size:9px;color:#666;margin-top:2px;}
.pvp{color:#c0392b;font-weight:700;}
.totalizacion{background:#f5f0eb;border-radius:8px;padding:12px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;}
.totalizacion .lbl{font-size:9px;color:#666;text-transform:uppercase;}
.val-big{font-size:18px;font-weight:700;color:#1a1a1a;}
.pvp-rec{background:#c0392b;border-radius:6px;padding:6px;}
.pvp-rec .lbl{color:rgba(255,255,255,0.8);}
.val-big-red{font-size:20px;font-weight:700;color:#fff;}
.footer{margin-top:20px;border-top:1px solid #eee;padding-top:10px;display:flex;justify-content:space-between;align-items:center;}
.footer img{height:24px;opacity:0.6;}
.footer p{font-size:9px;color:#aaa;}
@media print{body{padding:8px;}@page{margin:1cm;}}
</style>
</head>
<body>
<div class="header">
  <div>
    <div class="logos"><?=$logosHtml?></div>
    <div class="title-block">
      <h1><?=$modeLabel?></h1>
      <div class="ref">Ref: <?=xem($menu['id'])?> &nbsp;|&nbsp; Fecha: <?=$fechaEvento?> &nbsp;|&nbsp; <?=(int)$menu['n_personas']?> personas<?=$menu['lugar_evento']?' &nbsp;|&nbsp; '.xem($menu['lugar_evento']):''?></div>
      <div class="evento"><?=xem($menu['nombre_evento'])?></div>
      <?php if($menu['restaurant_name']): ?>
      <div style="font-size:10px;color:#666;margin-top:4px;font-weight:600"><?=xem($menu['restaurant_name'])?><?php if($menu['restaurant_address']): ?> &mdash; <?=xem($menu['restaurant_address'])?><?php if($menu['restaurant_city']): ?>, <?=xem($menu['restaurant_city'])?><?php endif; ?><?php endif; ?></div>
      <?php if($menu['restaurant_phone']): ?><div style="font-size:9px;color:#888"><?=xem($menu['restaurant_phone'])?></div><?php endif; ?>
      <?php endif; ?>
    </div>
  </div>
  <?php if($clienteHtml): ?>
  <div class="client-block"><?=$clienteHtml?></div>
  <?php endif; ?>
</div>

<?=$copaHtml?>

<div class="section">
  <div class="section-title">Composición del Menú</div>
  <table>
    <thead><tr>
      <th>Plato</th>
      <th style="text-align:center;width:60px">Pax</th>
      <?php if($mode==='full'): ?>
      <th style="text-align:right;width:90px">Coste/pax</th>
      <th style="text-align:right;width:90px">Coste total</th>
      <?php else: ?>
      <th colspan="2"></th>
      <?php endif; ?>
    </tr></thead>
    <tbody><?=$compRows?></tbody>
  </table>
</div>

<?=$valoracionHtml?>
<?=$notasHtml?>

<div class="footer">
  <img src="<?=$logoSymbio?>" onerror="this.style.display='none'">
  <p>SYMBIO by CookinUp &mdash; Generado el <?=$fechaHoy?></p>
</div>
<script>window.onload=function(){window.print();}</script>
</body>
</html>
