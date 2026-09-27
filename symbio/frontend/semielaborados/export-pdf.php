<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);
$restaurantId=(int)($_GET['restaurant_id']??(!empty($user['restaurantId'])?(int)$user['restaurantId']:0));
if(!$restaurantId)Response::error('Restaurante requerido',400);

$restaurant=Database::get('SELECT name,logo_url FROM restaurants WHERE id=? AND is_active=1',[$restaurantId]);
$rawStock=Database::all("SELECT ss.*,DATEDIFF(ss.fecha_caducidad,CURDATE()) as dias_caducidad FROM semielaborados_stock ss WHERE ss.restaurant_id=? AND ss.client_id=? AND ss.is_active=1 ORDER BY ss.ubicacion,ss.nombre",[$restaurantId,$clientId]);
$stockMap=[];
foreach($rawStock as $s){
    $key=$s['nombre'].'|'.$s['ubicacion'];
    if(!isset($stockMap[$key])){$stockMap[$key]=$s;}
    else{
        $stockMap[$key]['cantidad_disponible']+=(float)$s['cantidad_disponible'];
        if($s['fecha_caducidad']&&(!$stockMap[$key]['fecha_caducidad']||$s['fecha_caducidad']<$stockMap[$key]['fecha_caducidad'])){
            $stockMap[$key]['fecha_caducidad']=$s['fecha_caducidad'];
            $stockMap[$key]['dias_caducidad']=$s['dias_caducidad'];
        }
    }
}
$stock=array_values($stockMap);

$totalValor=0;$totalCantidad=0;
foreach($stock as $idx => $s){
    $recipe=Database::get('SELECT net_cost_per_unit,total_cost,net_quantity FROM base_recipes WHERE id=?',[$s['base_recipe_id']]);
    $coste=(float)($recipe['net_cost_per_unit']??0);
    if($coste<=0&&(float)($recipe['net_quantity']??0)>0)$coste=(float)($recipe['total_cost']??0)/(float)$recipe['net_quantity'];
    $stock[$idx]['coste_por_unidad']=round($coste,4);
    $stock[$idx]['valor_total']=round($coste*(float)$s['cantidad_disponible'],2);
    $totalValor+=$stock[$idx]['valor_total'];
    $totalCantidad+=(float)$s['cantidad_disponible'];
}

$ubLabels=['camara'=>'Cámara','congelador'=>'Congelador','almacen_seco'=>'Almacén Seco'];
$ubColors=['camara'=>'#2980b9','congelador'=>'#16a085','almacen_seco'=>'#e67e22'];
$porUbicacion=['camara'=>[],'congelador'=>[],'almacen_seco'=>[]];
foreach($stock as $s){$porUbicacion[$s['ubicacion']??'camara'][]=$s;}

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$restaurantLogo=$restaurant['logo_url']??'';
if($restaurantLogo&&!str_starts_with($restaurantLogo,'http'))$restaurantLogo='https://symbio.cookinup.es/uploads/'.$restaurantLogo;

function f2e($v){return number_format((float)$v,2,',','.');}
function f3e($v){return number_format((float)$v,3,',','.');}
function xee($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}

$rows='';$ubTotales=[];
foreach($porUbicacion as $ub=>$items){
    if(empty($items))continue;
    $color=$ubColors[$ub];$label=$ubLabels[$ub];
    $ubValor=0;$ubCant=0;
    $rows.='<tr><td colspan="7" style="background:'.$color.';color:#fff;font-weight:700;font-size:10px;text-transform:uppercase;padding:5px 10px;letter-spacing:0.5px">'.$label.'</td></tr>';
    foreach($items as $s){
        $diasCad=$s['dias_caducidad']!==null?(int)$s['dias_caducidad']:null;
        $cadStyle=$diasCad!==null&&$diasCad<=2?'color:#c0392b;font-weight:700':($diasCad!==null&&$diasCad<=5?'color:#e67e22;font-weight:600':'');
        $stockStyle=(float)$s['cantidad_minima']>0&&(float)$s['cantidad_disponible']<=(float)$s['cantidad_minima']?'color:#c0392b':'';
        $rows.='<tr>
            <td style="padding:4px 10px">'.xee($s['nombre']).'</td>
            <td style="text-align:center;padding:4px 8px;'.$stockStyle.'">'.f3e($s['cantidad_disponible']).'</td>
            <td style="text-align:center;padding:4px 8px">'.xee($s['unidad']).'</td>
            <td style="text-align:right;padding:4px 8px">'.f2e($s['coste_por_unidad']).' &euro;</td>
            <td style="text-align:right;padding:4px 8px;font-weight:600">'.f2e($s['valor_total']).' &euro;</td>
            <td style="text-align:center;padding:4px 8px;font-size:9px;'.$cadStyle.'">'.($diasCad!==null?$diasCad.'d':'—').'</td>
            <td style="text-align:center;padding:4px 8px;font-size:9px">'.($s['fecha_caducidad']?date('d/m/Y',strtotime($s['fecha_caducidad'])):'—').'</td>
        </tr>';
        $ubValor+=$s['valor_total'];$ubCant+=(float)$s['cantidad_disponible'];
    }
    $rows.='<tr style="background:#f5f0eb;font-weight:700;border-top:1px solid #ddd">
        <td style="padding:4px 10px;text-align:right">Subtotal '.$label.'</td>
        <td style="text-align:center;padding:4px 8px">'.f3e($ubCant).'</td>
        <td colspan="2"></td>
        <td style="text-align:right;padding:4px 8px;color:'.$color.'">'.f2e($ubValor).' &euro;</td>
        <td colspan="2"></td>
    </tr>';
    $ubTotales[$ub]=['valor'=>$ubValor,'cantidad'=>$ubCant,'label'=>$label,'color'=>$color];
}

$fechaHoy=date('d/m/Y');
header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Inventario Semielaborados — <?=xee($restaurant['name']??'')?></title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');

*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:20px;}
.header{border-bottom:3px solid #c0392b;padding-bottom:12px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:flex-start;}
.logos{display:flex;align-items:center;gap:12px;}
.logos img{height:32px;object-fit:contain;}
.title h1{font-size:14px;font-weight:700;color:#c0392b;text-transform:uppercase;}
.title p{font-size:10px;color:#666;margin-top:2px;}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:16px;}
.kpi{background:#f5f0eb;border-radius:8px;padding:8px;text-align:center;}
.kpi .val{font-size:16px;font-weight:700;}
.kpi .lbl{font-size:9px;color:#666;text-transform:uppercase;margin-top:1px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:5px 8px;text-align:left;font-size:9px;text-transform:uppercase;}
td{padding:4px 8px;border-bottom:1px solid #f0f0f0;}
tr:nth-child(even) td{background:#fafafa;}
.total-box{background:#1a1a1a;color:#fff;border-radius:8px;padding:12px;display:flex;justify-content:space-between;align-items:center;margin-top:12px;}
.total-box .lbl{font-size:10px;color:#ccc;}
.total-box .val{font-size:22px;font-weight:700;}
.footer{margin-top:16px;border-top:1px solid #eee;padding-top:8px;display:flex;justify-content:space-between;font-size:9px;color:#aaa;}
@media print{body{padding:8px;}@page{margin:1cm;}}
</style></head><body>
<div class="header">
  <div>
    <div class="logos">
      <img src="<?=$logoSymbio?>" onerror="this.style.display='none'">
      <?php if($restaurantLogo): ?><img src="<?=xee($restaurantLogo)?>" onerror="this.style.display='none'"><?php endif; ?>
    </div>
    <div class="title" style="margin-top:8px">
      <h1>Inventario de Semielaborados</h1>
      <p><?=xee($restaurant['name']??'')?> &nbsp;|&nbsp; Fecha: <?=$fechaHoy?></p>
    </div>
  </div>
  <div style="text-align:right;font-size:10px;color:#666">
    <p><?=count($stock)?> productos</p>
    <p><?=count(array_filter($porUbicacion,fn($v)=>!empty($v)))?> ubicaciones</p>
  </div>
</div>

<div class="kpis">
  <div class="kpi"><div class="val"><?=count($stock)?></div><div class="lbl">Productos</div></div>
  <?php foreach($ubTotales as $ub=>$t): ?>
  <div class="kpi" style="border-left:3px solid <?=$t['color']?>">
    <div class="val" style="color:<?=$t['color']?>"><?=f2e($t['valor'])?> &euro;</div>
    <div class="lbl"><?=$t['label']?></div>
  </div>
  <?php endforeach; ?>
</div>

<table>
  <thead><tr>
    <th>Producto</th>
    <th style="text-align:center;width:70px">Cantidad</th>
    <th style="text-align:center;width:40px">Ud.</th>
    <th style="text-align:right;width:80px">Coste/ud.</th>
    <th style="text-align:right;width:80px">Valor total</th>
    <th style="text-align:center;width:55px">Cad. días</th>
    <th style="text-align:center;width:70px">Fecha cad.</th>
  </tr></thead>
  <tbody><?=$rows?></tbody>
</table>

<div class="total-box">
  <div>
    <div class="lbl">VALOR TOTAL INVENTARIO</div>
    <div class="lbl" style="margin-top:2px">Cantidad total: <?=f3e($totalCantidad)?> uds.</div>
  </div>
  <div class="val"><?=f2e($totalValor)?> &euro;</div>
</div>

<div class="footer">
  <img src="<?=$logoSymbio?>" style="height:20px;opacity:0.5" onerror="this.style.display='none'">
  <p>SYMBIO by CookinUp &mdash; Inventario generado el <?=$fechaHoy?></p>
</div>
<script>window.onload=function(){window.print();}</script>
</body></html>
