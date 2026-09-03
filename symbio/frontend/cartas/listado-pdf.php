<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);$isSA=$user['role']==='superadmin';
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);

$carta=$isSA?Database::get("SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.postal_code as restaurant_postal,r.phone as restaurant_phone,bc.name as business_client_name,bc.logo_url as business_client_logo FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id LEFT JOIN business_clients bc ON c.business_client_id=bc.id WHERE c.id=? AND c.is_active=1",[$cartaId]):Database::get("SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.postal_code as restaurant_postal,r.phone as restaurant_phone,bc.name as business_client_name,bc.logo_url as business_client_logo FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id LEFT JOIN business_clients bc ON c.business_client_id=bc.id WHERE c.id=? AND c.client_id=? AND c.is_active=1",[$cartaId,$clientId]);
if(!$carta)Response::notFound('Carta no encontrada');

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

// Generar filas
$rows='';
foreach($porPartida as $partida=>$platos){
    $rows.='<tr class="partida-row"><td colspan="6">'.xelp($partida).'</td></tr>';
    foreach($platos as $p){
        $algs=$alergenosPorFicha[$p['ficha_id']]??[];
        $algHtml='';
        foreach($algs as $a){
            $icon=$a['icon_file']?'<img src="'.$baseAlergUrl.xelp($a['icon_file']).'" style="height:14px;width:14px;object-fit:contain;vertical-align:middle" onerror="this.style.display=\'none\'"> ':'';
            $algHtml.='<span style="display:inline-flex;align-items:center;gap:2px;margin:1px;font-size:8px;color:#666">'.$icon.xelp($a['allergen_name']).'</span>';
        }
        if(!$algHtml)$algHtml='<span style="color:#27ae60;font-size:8px;">✓ Sin alérgenos</span>';
        
        $pvp=$p['pvp']??0;$pvpIva=$p['pvp_with_vat']??0;$coste=$p['cost_per_portion']??0;
        $fc=$pvp>0&&$coste>0?round($coste/$pvp*100,1):0;
        
        $rows.='<tr>
          <td><strong>'.xelp($p['ficha_name']).'</strong>'.($p['is_vegan']?' <span style="color:#27ae60;font-size:9px;">🌱</span>':'').'</td>
          <td>'.xelp($p['composition']??'').'</td>
          <td style="text-align:center">'.xelp($p['temp_service']??'—').'</td>
          <td style="text-align:right">'.($pvp>0?number_format($pvp,2,',','.').' €':'—').'</td>
          <td style="text-align:right">'.($pvpIva>0?number_format($pvpIva,2,',','.').' €':'—').'</td>
          <td>'.$algHtml.'</td>
        </tr>';
    }
}

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Listado de Platos — <?=xelp($carta['name']??'')?></title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,Helvetica,sans-serif;font-size:10px;color:#1a1a1a;background:#fff;padding:15px;}
.doc-header{border-bottom:3px solid #c0392b;padding-bottom:12px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:flex-start;}
.logos{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}
.logos img{height:32px;object-fit:contain;}
.title-block h1{font-size:15px;font-weight:700;color:#c0392b;text-transform:uppercase;}
.title-block .carta-name{font-size:14px;font-weight:700;color:#1a1a1a;margin-top:3px;}
.title-block p{font-size:9px;color:#666;margin-top:2px;}
.stats{text-align:right;font-size:9px;color:#666;}
.stats strong{font-size:16px;display:block;color:#c0392b;}
table{width:100%;border-collapse:collapse;font-size:9.5px;}
th{background:#1a1a1a;color:#fff;padding:5px 8px;text-align:left;font-size:8.5px;text-transform:uppercase;letter-spacing:0.3px;}
td{padding:5px 8px;border-bottom:1px solid #f0f0f0;vertical-align:top;}
tr.partida-row td{background:#f5f0eb;font-size:10px;font-weight:700;color:#c0392b;padding:6px 8px;border-top:2px solid #c0392b;text-transform:uppercase;letter-spacing:0.5px;}
tr:not(.partida-row):nth-child(even) td{background:#fafafa;}
.footer{margin-top:14px;border-top:1px solid #eee;padding-top:8px;display:flex;justify-content:space-between;align-items:center;}
.footer img{height:18px;opacity:0.5;}
.footer p{font-size:8px;color:#aaa;}
@media print{body{padding:6px;}@page{margin:8mm;size:A4;}}
</style></head><body>
<div class="doc-header">
  <div>
    <div class="logos">
      <img src="<?=$logoSymbio?>" onerror="this.style.display='none'">
      <?php if($restaurantLogo): ?><img src="<?=xelp($restaurantLogo)?>" onerror="this.style.display='none'"><?php endif; ?>
      <?php if($clientLogo): ?><img src="<?=xelp($clientLogo)?>" onerror="this.style.display='none'"><?php endif; ?>
    </div>
    <div class="title-block" style="margin-top:8px">
      <h1>LISTADO DE PLATOS</h1>
      <div class="carta-name"><?=xelp($carta['name']??'')?></div>
      <p><?=xelp($carta['restaurant_name']??'')?><?=$carta['restaurant_city']?' · '.xelp($carta['restaurant_city']):'';?> &nbsp;|&nbsp; <?=$fechaHoy?></p>
    </div>
  </div>
  <div class="stats"><strong><?=count($fichas)?></strong>platos<br><?=count($porPartida)?> partidas</div>
</div>
<table>
  <thead>
    <tr>
      <th style="width:22%">Plato</th>
      <th style="width:28%">Composición</th>
      <th style="width:10%;text-align:center">T° Servicio</th>
      <th style="width:9%;text-align:right">PVP</th>
      <th style="width:9%;text-align:right">PVP+IVA</th>
      <th style="width:22%">Alérgenos</th>
    </tr>
  </thead>
  <tbody><?=$rows?></tbody>
</table>
<div class="footer">
  <img src="<?=$logoSymbio?>" onerror="this.style.display='none'">
  <p>SYMBIO by CookinUp &mdash; <?=$fechaHoy?> &mdash; <?=xelp($carta['name']??'')?></p>
</div>
<script>window.onload=function(){window.print();}</script>
</body></html>
