<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);

$cierre=Database::get("SELECT sc.*,r.name as restaurant_name,r.logo_url as restaurant_logo FROM semielaborados_cierres sc LEFT JOIN restaurants r ON sc.restaurant_id=r.id WHERE sc.id=? AND sc.client_id=?",[$id,$clientId]);
if(!$cierre)Response::notFound('Cierre no encontrado');

$items=json_decode($cierre['items_json']??'[]',true);
$tipoLabel=['mensual'=>'Cierre Mensual','temporada'=>'Cierre de Temporada','anual'=>'Cierre Anual'][$cierre['tipo']]??$cierre['tipo'];
$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$restaurantLogo=$cierre['restaurant_logo']??'';
if($restaurantLogo&&!str_starts_with($restaurantLogo,'http'))$restaurantLogo='https://symbio.cookinup.es/uploads/'.$restaurantLogo;

function xec($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function f2c($v){return number_format((float)$v,2,',','.');}
function f3c($v){return number_format((float)$v,3,',','.');}

// Agrupar por ubicación
$porUbicacion=['camara'=>[],'congelador'=>[],'almacen_seco'=>[]];
foreach($items as $item){$porUbicacion[$item['ubicacion']??'camara'][]=$item;}
$ubLabels=['camara'=>'Cámara','congelador'=>'Congelador','almacen_seco'=>'Almacén Seco'];

$rows='';
foreach($porUbicacion as $ub=>$ubItems){
    if(empty($ubItems))continue;
    $rows.='<tr><td colspan="6" style="background:#1a1a1a;color:#fff;font-weight:700;font-size:10px;text-transform:uppercase;padding:5px 10px;letter-spacing:0.5px">'.$ubLabels[$ub].'</td></tr>';
    $subtotal=0;
    foreach($ubItems as $item){
        $subtotal+=$item['valor_total'];
        $diasCad=$item['fecha_caducidad']?((int)((strtotime($item['fecha_caducidad'])-time())/86400)):null;
        $cadStyle=$diasCad!==null&&$diasCad<=5?'color:#c0392b;font-weight:700':'';
        $rows.='<tr>
            <td style="padding:4px 10px">'.xec($item['nombre']).'</td>
            <td style="text-align:center;padding:4px 8px">'.f3c($item['cantidad']).'</td>
            <td style="text-align:center;padding:4px 8px">'.xec($item['unidad']).'</td>
            <td style="text-align:right;padding:4px 8px">'.f2c($item['coste_por_unidad']).' &euro;</td>
            <td style="text-align:right;padding:4px 8px;font-weight:600">'.f2c($item['valor_total']).' &euro;</td>
            <td style="text-align:center;padding:4px 8px;font-size:9px;'.$cadStyle.'">'.($item['fecha_caducidad']?date('d/m/Y',strtotime($item['fecha_caducidad'])):'—').'</td>
        </tr>';
    }
    $rows.='<tr style="background:#f5f0eb;font-weight:700"><td colspan="4" style="text-align:right;padding:4px 10px">Subtotal '.$ubLabels[$ub].'</td><td style="text-align:right;padding:4px 8px;color:#c0392b">'.f2c($subtotal).' &euro;</td><td></td></tr>';
}

$fechaHoy=date('d/m/Y');
$fechaCierre=date('d/m/Y',strtotime($cierre['fecha_cierre']));
$fechaInicio=$cierre['fecha_inicio_periodo']?date('d/m/Y',strtotime($cierre['fecha_inicio_periodo'])):'—';

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html><html><head><meta charset="UTF-8">
<title><?=$tipoLabel?> — <?=xec($cierre['restaurant_name'])?></title>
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
.kpi{background:#f5f0eb;border-radius:8px;padding:10px;text-align:center;}
.kpi .val{font-size:18px;font-weight:700;}
.kpi .lbl{font-size:9px;color:#666;text-transform:uppercase;margin-top:2px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:5px 8px;text-align:left;font-size:9px;text-transform:uppercase;}
td{padding:4px 8px;border-bottom:1px solid #f0f0f0;}
tr:nth-child(even) td{background:#fafafa;}
.total-box{background:#1a1a1a;color:#fff;border-radius:8px;padding:12px;display:flex;justify-content:space-between;align-items:center;margin-top:12px;}
.total-box .lbl{font-size:11px;color:#ccc;}
.total-box .val{font-size:22px;font-weight:700;color:#fff;}
.footer{margin-top:16px;border-top:1px solid #eee;padding-top:8px;display:flex;justify-content:space-between;font-size:9px;color:#aaa;}
@media print{body{padding:8px;}@page{margin:1cm;}}
</style></head><body>
<div class="header">
  <div>
    <div class="logos">
      <img src="<?=$logoSymbio?>" onerror="this.style.display='none'">
      <?php if($restaurantLogo): ?><img src="<?=xec($restaurantLogo)?>" onerror="this.style.display='none'"><?php endif; ?>
    </div>
    <div class="title" style="margin-top:8px">
      <h1><?=$tipoLabel?> de Inventario de Semielaborados</h1>
      <p><?=xec($cierre['restaurant_name'])?> &nbsp;|&nbsp; Período: <?=$fechaInicio?> — <?=$fechaCierre?></p>
    </div>
  </div>
  <div style="text-align:right;font-size:10px;color:#666">
    <p>Generado: <?=$fechaHoy?></p>
    <p>Por: <?=xec($cierre['created_by']??'')?></p>
  </div>
</div>

<div class="kpis">
  <div class="kpi"><div class="val"><?=count($items)?></div><div class="lbl">Productos en stock</div></div>
  <div class="kpi"><div class="val" style="color:#27ae60"><?=f3c($cierre['total_entradas_periodo'])?></div><div class="lbl">Entradas período</div></div>
  <div class="kpi"><div class="val" style="color:#c0392b"><?=f3c($cierre['total_salidas_periodo'])?></div><div class="lbl">Salidas período</div></div>
  <div class="kpi"><div class="val" style="color:#2980b9"><?=f2c($cierre['total_valor'])?> &euro;</div><div class="lbl">Valor total stock</div></div>
</div>

<table>
  <thead><tr>
    <th>Producto</th>
    <th style="text-align:center;width:70px">Cantidad</th>
    <th style="text-align:center;width:40px">Ud.</th>
    <th style="text-align:right;width:80px">Coste/ud.</th>
    <th style="text-align:right;width:80px">Valor total</th>
    <th style="text-align:center;width:70px">Caducidad</th>
  </tr></thead>
  <tbody><?=$rows?></tbody>
</table>

<div class="total-box">
  <div><div class="lbl">VALOR TOTAL INVENTARIO</div><div class="lbl" style="margin-top:2px">Stock final <?=$fechaCierre?></div></div>
  <div class="val"><?=f2c($cierre['total_valor'])?> &euro;</div>
</div>

<?php if($cierre['notas']): ?>
<div style="background:#fffbf0;border-left:3px solid #f39c12;padding:8px 12px;border-radius:0 6px 6px 0;margin-top:12px;font-size:10px">
  <strong>Notas:</strong> <?=xec($cierre['notas'])?>
</div>
<?php endif; ?>

<div class="footer">
  <img src="<?=$logoSymbio?>" style="height:20px;opacity:0.5" onerror="this.style.display='none'">
  <p>SYMBIO by CookinUp &mdash; <?=$tipoLabel?> generado el <?=$fechaHoy?></p>
</div>
<script>window.onload=function(){window.print();}</script>
</body></html>
