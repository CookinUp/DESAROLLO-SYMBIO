<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);$isSA=$user['role']==='superadmin';
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);

$carta=$isSA?Database::get("SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.postal_code as restaurant_postal,r.phone as restaurant_phone,bc.name as business_client_name,bc.logo_url as business_client_logo FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id LEFT JOIN business_clients bc ON c.business_client_id=bc.id WHERE c.id=? AND c.is_active=1",[$cartaId]):Database::get("SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.postal_code as restaurant_postal,r.phone as restaurant_phone,bc.name as business_client_name,bc.logo_url as business_client_logo FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id LEFT JOIN business_clients bc ON c.business_client_id=bc.id WHERE c.id=? AND c.client_id=? AND c.is_active=1",[$cartaId,$clientId]);
if(!$carta)Response::notFound('Carta no encontrada');

// Datos del admin (empresa consultora)
try{$adminUser=Database::get("SELECT c.company_name,c.nombre_comercial,c.logo_url FROM users u LEFT JOIN clients c ON u.client_id=c.id WHERE u.client_id=? AND u.role='admin' LIMIT 1",[$clientId]);}catch(Exception $e){$adminUser=null;}
$adminLogo=$adminUser?($adminUser['logo_url']??''):'';
if($adminLogo&&!str_starts_with($adminLogo,'http'))$adminLogo='https://symbio.cookinup.es/uploads/'.$adminLogo;

// Fichas agrupadas por partida
$fichas=Database::all("SELECT cf.*,ft.name as ficha_name,ft.partida_id,ft.portions,ft.total_cost,ft.cost_per_portion,ft.pvp,ft.pvp_with_vat,ft.ratio_cost_income,ft.is_vegan,ft.composition,ft.temp_service,ft.vajilla,p.name as partida_name FROM carta_fichas cf JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id LEFT JOIN partidas p ON ft.partida_id=p.id WHERE cf.carta_id=? AND cf.is_active=1 ORDER BY p.name,ft.name",[$cartaId]);

// Alérgenos por ficha
$fichaIds=array_column($fichas,'ficha_id');
$alergenosPorFicha=[];
if(!empty($fichaIds)){
    $placeholders=implode(',',array_fill(0,count($fichaIds),'?'));
    $algs=Database::all("SELECT fi.ficha_id,a.name as allergen_name,a.icon_file,pa.contains,pa.traces FROM ficha_ingredients fi JOIN products p ON fi.product_id=p.id JOIN product_allergens pa ON pa.product_id=p.id JOIN allergens a ON pa.allergen_id=a.id WHERE fi.ficha_id IN ($placeholders) AND pa.contains=1 GROUP BY fi.ficha_id,a.id ORDER BY a.sort_order",$fichaIds);
    foreach($algs as $a) $alergenosPorFicha[$a['ficha_id']][]=$a;
}

function xelp($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$restaurantLogo=$carta['restaurant_logo']??'';
if($restaurantLogo&&!str_starts_with($restaurantLogo,'http'))$restaurantLogo='https://symbio.cookinup.es/uploads/'.$restaurantLogo;
$clientLogo=$carta['business_client_logo']??'';
if($clientLogo&&!str_starts_with($clientLogo,'http'))$clientLogo='https://symbio.cookinup.es/uploads/'.$clientLogo;
$baseAlergUrl='https://symbio.cookinup.es/assets/alergenos/';
$fechaHoy=date('d/m/Y');

// Agrupar por partida
$porPartida=[];
foreach($fichas as $f){
    $partida=$f['partida_name']??'Sin partida';
    $porPartida[$partida][]=$f;
}

// Generar filas — SIN composición, SIN Tª servicio, CON Food Cost
$rows='';
foreach($porPartida as $partida=>$platos){
    $rows.='<tr class="partida-row"><td colspan="6">'.xelp($partida).'</td></tr>';
    foreach($platos as $p){
        $algs=$alergenosPorFicha[$p['ficha_id']]??[];
        $algHtml='';
        foreach($algs as $a){
            $icon=$a['icon_file']?'<img src="'.$baseAlergUrl.xelp($a['icon_file']).'" style="height:14px;width:14px;object-fit:contain;vertical-align:middle" onerror="this.style.display=\'none\'"> ':'';
            $algHtml.='<span style="display:inline-flex;align-items:center;gap:2px;margin:1px;font-size:8px;color:#555">'.$icon.xelp($a['allergen_name']).'</span>';
        }
        if(!$algHtml)$algHtml='<span style="color:#27ae60;font-size:8px;">&#10003; Sin al&eacute;rgenos</span>';

        $pvp=$p['pvp']??0;$pvpIva=$p['pvp_with_vat']??0;$coste=$p['cost_per_portion']??0;
        $fc=$pvp>0&&$coste>0?round($coste/$pvp*100,1):0;
        $fcColor=$fc>0?($fc<=30?'color:#27ae60;font-weight:700':($fc<=40?'color:#e67e22;font-weight:700':'color:#c0392b;font-weight:700')):'color:#888';

        $rows.='<tr>
          <td><strong>'.xelp($p['ficha_name']).'</strong>'.($p['is_vegan']?' <span style="color:#27ae60;font-size:9px;">&#127807;</span>':'').'</td>
          <td style="text-align:right">'.($pvp>0?number_format($pvp,2,',','.').' &euro;':'&mdash;').'</td>
          <td style="text-align:right">'.($pvpIva>0?number_format($pvpIva,2,',','.').' &euro;':'&mdash;').'</td>
          <td style="text-align:right">'.($coste>0?number_format($coste,2,',','.').' &euro;':'&mdash;').'</td>
          <td style="text-align:center;'.$fcColor.'">'.($fc>0?$fc.'%':'&mdash;').'</td>
          <td>'.$algHtml.'</td>
        </tr>';
    }
}

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Listado de Platos &mdash; <?=xelp($carta['name']??'')?></title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:20px;}
.doc-header{border-bottom:3px solid #c0392b;padding-bottom:14px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:flex-start;}
.header-left{display:flex;flex-direction:column;gap:10px;}
.logos{display:flex;align-items:center;gap:14px;flex-wrap:wrap;}
.logos img{height:36px;object-fit:contain;max-width:140px;}
.title-block h1{font-size:16px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:1px;}
.title-block .carta-name{font-size:14px;font-weight:700;color:#1a1a1a;margin-top:4px;}
.title-block p{font-size:10px;color:#666;margin-top:3px;}
.stats{text-align:right;font-size:10px;color:#666;flex-shrink:0;}
.stats strong{font-size:22px;display:block;color:#c0392b;font-weight:700;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:6px 10px;text-align:left;font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;}
td{padding:5px 10px;border-bottom:1px solid #f0f0f0;vertical-align:middle;}
tr.partida-row td{background:#f5f0eb;font-size:11px;font-weight:700;color:#c0392b;padding:7px 10px;border-top:2px solid #c0392b;text-transform:uppercase;letter-spacing:0.8px;}
tr:not(.partida-row):nth-child(even) td{background:#fafafa;}
.footer{margin-top:16px;border-top:1px solid #eee;padding-top:8px;display:flex;justify-content:space-between;align-items:center;}
.footer-left{font-size:9px;color:#aaa;}
.footer-right{display:flex;align-items:center;gap:6px;}
.footer-right img{height:16px;opacity:0.4;}
.footer-right span{font-size:9px;color:#bbb;}
@media print{body{padding:8px;}@page{margin:8mm;size:A4;}}
</style>
</head>
<body>

<!-- CABECERA -->
<div class="doc-header">
  <div class="header-left">
    <div class="logos">
      <?php if($adminLogo): ?>
        <img src="<?=xelp($adminLogo)?>" onerror="this.style.display='none'" alt="Empresa">
      <?php endif; ?>
      <?php if($clientLogo): ?>
        <img src="<?=xelp($clientLogo)?>" onerror="this.style.display='none'" alt="Cliente">
      <?php endif; ?>
      <?php if($restaurantLogo): ?>
        <img src="<?=xelp($restaurantLogo)?>" onerror="this.style.display='none'" alt="Restaurante">
      <?php endif; ?>
      <?php if(!$adminLogo&&!$clientLogo&&!$restaurantLogo): ?>
        <img src="<?=$logoSymbio?>" onerror="this.style.display='none'" alt="SYMBIO">
      <?php endif; ?>
    </div>
    <div class="title-block">
      <h1>LISTADO DE PLATOS</h1>
      <div class="carta-name"><?=xelp($carta['name']??'')?></div>
      <p><?=xelp($carta['restaurant_name']??'')?><?=$carta['restaurant_city']?' &middot; '.xelp($carta['restaurant_city']):'';?> &nbsp;|&nbsp; <?=$fechaHoy?></p>
    </div>
  </div>
  <div class="stats">
    <strong><?=count($fichas)?></strong>
    platos<br><?=count($porPartida)?> partidas
  </div>
</div>

<!-- TABLA -->
<table>
  <thead>
    <tr>
      <th style="width:32%">Plato</th>
      <th style="width:9%;text-align:right">PVP</th>
      <th style="width:9%;text-align:right">PVP+IVA</th>
      <th style="width:10%;text-align:right">Coste/Pax</th>
      <th style="width:10%;text-align:center">Food Cost</th>
      <th style="width:35%">Al&eacute;rgenos</th>
    </tr>
  </thead>
  <tbody><?=$rows?></tbody>
</table>

<!-- PIE DE PÁGINA -->
<div class="footer">
  <div class="footer-left">
    <?=xelp($carta['name']??'')?> &nbsp;&middot;&nbsp; <?=xelp($carta['restaurant_name']??'')?> &nbsp;&middot;&nbsp; <?=$fechaHoy?>
  </div>
  <div class="footer-right">
    <img src="<?=$logoSymbio?>" onerror="this.style.display='none'" alt="SYMBIO">
    <span>Powered by SYMBIO</span>
  </div>
</div>

<script>window.onload=function(){window.print();}</script>
</body>
</html>