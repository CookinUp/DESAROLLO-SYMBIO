<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);$isSA=$user['role']==='superadmin';
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);

$carta=$isSA?Database::get("SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id WHERE c.id=? AND c.is_active=1",[$cartaId]):Database::get("SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id WHERE c.id=? AND c.client_id=? AND c.is_active=1",[$cartaId,$clientId]);
if(!$carta)Response::notFound('Carta no encontrada');

$fichas=Database::all("SELECT cf.ficha_id,ft.name as ficha_name,p.name as partida_name FROM carta_fichas cf JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id LEFT JOIN partidas p ON ft.partida_id=p.id WHERE cf.carta_id=? AND cf.is_active=1 ORDER BY p.name,ft.name",[$cartaId]);

// Mise en place - deduplicar solo dentro de la misma ficha
// (misma elaboración puede aparecer en varios platos distintos)
$miseItems=[];
foreach($fichas as $f){
    $seenInFicha=[];
    $items=Database::all("SELECT * FROM ficha_mise_en_place WHERE ficha_id=? ORDER BY sort_order",[$f['ficha_id']]);
    foreach($items as $item){
        // Solo deduplicar si la misma elaboración aparece dos veces en la MISMA ficha
        $key=md5(strtolower(trim($item['elaboration']??'').trim($item['conservation']??'')));
        if(isset($seenInFicha[$key]))continue;
        $seenInFicha[$key]=true;
        $miseItems[]=['ficha_name'=>$f['ficha_name'],'partida_name'=>$f['partida_name']??'','elaboration'=>$item['elaboration'],'conservation'=>$item['conservation'],'observations'=>$item['observations']];
    }
}

header('Content-Type: text/html; charset=UTF-8');
$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$restaurantLogo=$carta['restaurant_logo']??'';
$restaurantName=$carta['restaurant_name']??'';
$days=['LUN','MAR','MI&Eacute;','JUE','VIE','S&Aacute;B','DOM'];

echo '<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Check List &mdash; '.htmlspecialchars($carta['name']).'</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,Helvetica,sans-serif;font-size:9px;color:#1a1a1a;background:#fff;}
@page{size:A4 landscape;margin:0.8cm;}
@media print{body{padding:0;}}
.header{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #c0392b;padding-bottom:8px;margin-bottom:10px;}
.header-left{display:flex;align-items:center;gap:12px;}
.restaurant-logo{max-height:45px;max-width:80px;object-fit:contain;}
.restaurant-name{font-size:11px;font-weight:700;color:#c0392b;margin-bottom:2px;}
.header-title{font-size:12px;font-weight:700;color:#1a1a1a;}
.header-sub{font-size:8px;color:#888;margin-top:2px;}
table{width:100%;border-collapse:collapse;font-size:8px;}
th{background:#1a1a1a;color:#fff;padding:4px 5px;text-align:left;font-size:8px;text-transform:uppercase;white-space:nowrap;}
th.day{text-align:center;width:26px;font-size:7px;}
td{padding:3px 5px;border-bottom:1px solid #eee;vertical-align:middle;}
td.check{text-align:center;border-left:1px solid #eee;padding:2px;}
tr:nth-child(even) td{background:#fafafa;}
.ficha-header td{background:#f5f0eb;font-weight:700;color:#c0392b;font-size:8px;padding:4px 5px;}
.check-box{width:14px;height:14px;border:1px solid #bbb;display:inline-block;border-radius:2px;}
.footer{margin-top:8px;font-size:8px;color:#aaa;display:flex;justify-content:space-between;}
</style></head><body>

<div class="header">
  <div class="header-left">
    '.($restaurantLogo?'<img src="'.htmlspecialchars($restaurantLogo).'" class="restaurant-logo" onerror="this.style.display=\'none\'">':'').'
    <div>
      '.($restaurantName?'<div class="restaurant-name">'.htmlspecialchars($restaurantName).'</div>':'').'
      <div class="header-title">CHECK LIST MISE EN PLACE &mdash; '.htmlspecialchars($carta['name']).'</div>
      <div class="header-sub">'.htmlspecialchars($carta['season']??'').' '.($carta['year']??'').' &nbsp;|&nbsp; Semana: _____________ &nbsp;|&nbsp; Responsable: _____________</div>
    </div>
  </div>
  <img src="'.$logoSymbio.'" style="height:26px;" onerror="this.style.display=\'none\'">
</div>

<table>
  <thead>
    <tr>
      <th style="width:130px">Ficha T&eacute;cnica</th>
      <th style="width:150px">Elaboraci&oacute;n</th>
      <th style="width:140px">Conservaci&oacute;n</th>';
foreach($days as $d)echo '<th class="day">'.$d.'</th>';
echo '<th style="width:110px">Observaciones</th>
    </tr>
  </thead>
  <tbody>';

$lastFicha='';
foreach($miseItems as $item){
    if($item['ficha_name']!==$lastFicha){
        $cols=3+count($days)+1;
        echo '<tr class="ficha-header"><td colspan="'.$cols.'">'.htmlspecialchars($item['ficha_name']).' '.($item['partida_name']?'&mdash; '.htmlspecialchars($item['partida_name']):'').'</td></tr>';
        $lastFicha=$item['ficha_name'];
    }
    echo '<tr><td></td><td>'.htmlspecialchars($item['elaboration']??'').'</td><td>'.htmlspecialchars($item['conservation']??'').'</td>';
    foreach($days as $d)echo '<td class="check"><div class="check-box"></div></td>';
    echo '<td>'.htmlspecialchars($item['observations']??'').'</td></tr>';
}

echo '</tbody></table>
<div class="footer">
  <span>SYMBIO by Cookin\'Up &nbsp;|&nbsp; '.htmlspecialchars($carta['name']).' &nbsp;|&nbsp; '.date('d/m/Y').'</span>
  <span>Total elaboraciones: '.count($miseItems).'</span>
</div>
</body></html>';
