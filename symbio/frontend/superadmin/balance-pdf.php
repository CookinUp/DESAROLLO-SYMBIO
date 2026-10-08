<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
if($user['role']!=='superadmin')Response::forbidden('Solo superadmin');

$fechaInicio=getParam('fecha_inicio',date('Y-01-01'));
$fechaFin=getParam('fecha_fin',date('Y-12-31'));
$trimestre=getParam('trimestre','');

if($trimestre){
    $year=date('Y');
    $trimestres=['T1'=>[$year.'-01-01',$year.'-03-31'],'T2'=>[$year.'-04-01',$year.'-06-30'],'T3'=>[$year.'-07-01',$year.'-09-30'],'T4'=>[$year.'-10-01',$year.'-12-31']];
    if(isset($trimestres[$trimestre]))[$fechaInicio,$fechaFin]=$trimestres[$trimestre];
}

// Datos empresa
try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??['company_name'=>'CookinUp','tax_id'=>'','address'=>''];

// Ingresos facturados
try{$facturasLicencias=Database::all("SELECT numero,fecha,total,iva_importe,subtotal,estado FROM symbio_facturas WHERE estado='pagada' AND fecha>=? AND fecha<=? ORDER BY fecha",[$fechaInicio,$fechaFin]);}catch(Exception $e){$facturasLicencias=[];}
$totalIngresosFacturados=array_sum(array_column($facturasLicencias,'subtotal'));
$ivaRepercutido=array_sum(array_column($facturasLicencias,'iva_importe'));

// Gastos
$gastos=Database::all("SELECT * FROM superadmin_gastos WHERE tipo='gasto' AND is_active=1 AND fecha>=? AND fecha<=? ORDER BY categoria,fecha",[$fechaInicio,$fechaFin]);
$totalGastos=array_sum(array_column($gastos,'total'));
$totalDeducible=array_sum(array_map(fn($g)=>$g['deducible']?(float)$g['total']:0,$gastos));
$ivaSoportado=array_sum(array_column($gastos,'iva_importe'));

// Ingresos extracontables
$ingresosExtra=Database::all("SELECT * FROM superadmin_gastos WHERE tipo='ingreso' AND is_active=1 AND fecha>=? AND fecha<=? ORDER BY fecha",[$fechaInicio,$fechaFin]);
$totalExtra=array_sum(array_column($ingresosExtra,'total'));

// Cálculos
$totalIngresos=$totalIngresosFacturados+$totalExtra;
$resultadoContable=$totalIngresosFacturados-$totalDeducible;
$resultadoReal=$totalIngresos-$totalGastos;
$ivaLiquidar=$ivaRepercutido-$ivaSoportado;

// Por categoría
$porCat=Database::all("SELECT categoria,SUM(total) as total,COUNT(*) as cnt FROM superadmin_gastos WHERE tipo='gasto' AND is_active=1 AND fecha>=? AND fecha<=? GROUP BY categoria ORDER BY total DESC",[$fechaInicio,$fechaFin]);

$catLabels=['seguridad_social'=>'Seguridad Social','oficina'=>'Oficina','viajes'=>'Viajes','tickets'=>'Tickets/Varios','impuestos'=>'Impuestos','personal'=>'Personal','marketing'=>'Marketing','otros'=>'Otros'];

function xe($v){return html_entity_decode((string)$v,ENT_QUOTES|ENT_HTML5,'UTF-8');}
function f2($v){return number_format((float)$v,2,',','.');}
function fDate($d){return $d?date('d/m/Y',strtotime($d)):'-';}

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$periodoLabel=date('d/m/Y',strtotime($fechaInicio)).' — '.date('d/m/Y',strtotime($fechaFin));
$trimestreLabel=$trimestre?(" — $trimestre"):'';
$fechaHoy=date('d/m/Y');

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Balance <?=xe($periodoLabel)?></title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:30px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:16px;margin-bottom:20px;}
.doc-info h1{font-size:18px;font-weight:700;color:#1a1a1a;text-transform:uppercase;}
.doc-info .periodo{font-size:12px;color:#c0392b;font-weight:700;margin-top:4px;}
.doc-info .fecha{font-size:10px;color:#888;margin-top:2px;}
.empresa p{font-size:10px;color:#333;line-height:1.7;}
.empresa .name{font-size:13px;font-weight:700;}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:20px;}
.kpi{background:#f9f6f3;border-radius:8px;padding:12px;text-align:center;border:1px solid #e8ddd4;}
.kpi label{font-size:8px;color:#888;text-transform:uppercase;letter-spacing:0.5px;display:block;margin-bottom:4px;}
.kpi .val{font-size:14px;font-weight:700;color:#1a1a1a;}
.kpi.green .val{color:#27ae60;}
.kpi.red .val{color:#c0392b;}
.kpi.blue .val{color:#2980b9;}
.section{margin-bottom:20px;}
.section h2{font-size:10px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;border-bottom:2px solid #c0392b;padding-bottom:4px;margin-bottom:10px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:5px 8px;text-align:left;font-size:9px;text-transform:uppercase;}
td{padding:4px 8px;border-bottom:1px solid #f0f0f0;}
tr:nth-child(even) td{background:#fafafa;}
.text-right{text-align:right;}
.fw{font-weight:700;}
.resultado-box{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;}
.res-card{border-radius:8px;padding:14px;}
.res-card.contable{background:#edfaf1;border:1px solid #27ae60;}
.res-card.real{background:#f9f6f3;border:1px solid #e8ddd4;}
.res-card.iva{background:#fdf0ee;border:1px solid #c0392b;}
.res-card h3{font-size:9px;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;font-weight:700;}
.res-card .amount{font-size:18px;font-weight:700;}
.res-card .sub{font-size:9px;color:#888;margin-top:4px;}
.footer{margin-top:24px;border-top:1px solid #eee;padding-top:10px;display:flex;justify-content:space-between;align-items:center;}
.footer img{height:20px;opacity:0.6;}
.footer p{font-size:9px;color:#aaa;}
.badge{display:inline-block;padding:1px 6px;border-radius:8px;font-size:8px;font-weight:700;}
.badge-green{background:#edfaf1;color:#27ae60;}
.badge-red{background:#fdf0ee;color:#c0392b;}
@media print{body{padding:15px;}}
</style>
</head>
<body>

<div class="header">
  <div class="empresa">
    <div class="name"><?=xe($emp['company_name']??'CookinUp')?></div>
    <p>
      <?php if(!empty($emp['tax_id'])):?>CIF/NIF: <?=xe($emp['tax_id'])?><br><?php endif;?>
      <?php if(!empty($emp['address'])):?><?=xe($emp['address'])?><br><?php endif;?>
    </p>
  </div>
  <div class="doc-info" style="text-align:right">
    <h1>Balance Económico<?=xe($trimestreLabel)?></h1>
    <div class="periodo"><?=xe($periodoLabel)?></div>
    <div class="fecha">Generado: <?=xe($fechaHoy)?></div>
  </div>
</div>

<!-- KPIs principales -->
<div class="kpis">
  <div class="kpi green">
    <label>Total Ingresos</label>
    <div class="val"><?=f2($totalIngresos)?> €</div>
  </div>
  <div class="kpi red">
    <label>Total Gastos</label>
    <div class="val"><?=f2($totalGastos)?> €</div>
  </div>
  <div class="kpi <?=$resultadoReal>=0?'green':'red'?>">
    <label>Resultado Real</label>
    <div class="val"><?=f2($resultadoReal)?> €</div>
  </div>
  <div class="kpi blue">
    <label>IVA a Liquidar</label>
    <div class="val"><?=f2($ivaLiquidar)?> €</div>
  </div>
</div>

<!-- Resultados -->
<div class="resultado-box">
  <div class="res-card contable">
    <h3 style="color:#27ae60">Resultado Contable</h3>
    <div class="amount" style="color:<?=$resultadoContable>=0?'#27ae60':'#c0392b'?>"><?=f2($resultadoContable)?> €</div>
    <div class="sub">Ingresos facturados (<?=f2($totalIngresosFacturados)?> €) − Gastos deducibles (<?=f2($totalDeducible)?> €)</div>
  </div>
  <div class="res-card iva">
    <h3 style="color:#c0392b">Liquidación IVA</h3>
    <div class="amount" style="color:<?=$ivaLiquidar>=0?'#c0392b':'#27ae60'?>"><?=f2($ivaLiquidar)?> €</div>
    <div class="sub">IVA repercutido (<?=f2($ivaRepercutido)?> €) − IVA soportado (<?=f2($ivaSoportado)?> €)</div>
  </div>
</div>

<!-- Ingresos facturados -->
<div class="section">
  <h2>Ingresos Facturados — Licencias Symbio</h2>
  <?php if(empty($facturasLicencias)):?>
    <p style="color:#aaa;font-style:italic;padding:8px 0">Sin facturas cobradas en este período</p>
  <?php else:?>
  <table>
    <thead><tr><th>Nº Factura</th><th>Fecha</th><th>Base</th><th>IVA</th><th class="text-right">Total</th></tr></thead>
    <tbody>
    <?php foreach($facturasLicencias as $f):?>
      <tr>
        <td class="fw"><?=xe($f['numero'])?></td>
        <td><?=fDate($f['fecha'])?></td>
        <td class="text-right"><?=f2($f['subtotal'])?> €</td>
        <td class="text-right"><?=f2($f['iva_importe'])?> €</td>
        <td class="text-right fw"><?=f2($f['total'])?> €</td>
      </tr>
    <?php endforeach;?>
    </tbody>
    <tfoot>
      <tr style="background:#f0f0f0">
        <td colspan="2" class="fw text-right">TOTAL</td>
        <td class="text-right fw"><?=f2($totalIngresosFacturados)?> €</td>
        <td class="text-right fw"><?=f2($ivaRepercutido)?> €</td>
        <td class="text-right fw" style="color:#27ae60"><?=f2($totalIngresosFacturados+$ivaRepercutido)?> €</td>
      </tr>
    </tfoot>
  </table>
  <?php endif;?>
</div>

<!-- Gastos por categoría -->
<div class="section">
  <h2>Gastos por Categoría</h2>
  <?php if(empty($porCat)):?>
    <p style="color:#aaa;font-style:italic;padding:8px 0">Sin gastos en este período</p>
  <?php else:?>
  <table>
    <thead><tr><th>Categoría</th><th class="text-right">Nº</th><th class="text-right">Total</th><th class="text-right">% s/total</th></tr></thead>
    <tbody>
    <?php foreach($porCat as $pc):?>
      <tr>
        <td><?=xe($catLabels[$pc['categoria']]??$pc['categoria'])?></td>
        <td class="text-right"><?=xe($pc['cnt'])?></td>
        <td class="text-right fw"><?=f2($pc['total'])?> €</td>
        <td class="text-right"><?=$totalGastos>0?number_format($pc['total']/$totalGastos*100,1):'0'?>%</td>
      </tr>
    <?php endforeach;?>
    </tbody>
    <tfoot>
      <tr style="background:#f0f0f0">
        <td class="fw">TOTAL GASTOS</td>
        <td></td>
        <td class="text-right fw" style="color:#c0392b"><?=f2($totalGastos)?> €</td>
        <td></td>
      </tr>
    </tfoot>
  </table>
  <?php endif;?>
</div>

<!-- Detalle gastos -->
<div class="section">
  <h2>Detalle de Gastos</h2>
  <?php if(empty($gastos)):?>
    <p style="color:#aaa;font-style:italic;padding:8px 0">Sin gastos en este período</p>
  <?php else:?>
  <table>
    <thead><tr><th>Fecha</th><th>Categoría</th><th>Concepto</th><th>Proveedor</th><th class="text-right">Base</th><th class="text-right">IVA</th><th class="text-right">Total</th><th>Deducible</th></tr></thead>
    <tbody>
    <?php foreach($gastos as $g):?>
      <tr>
        <td><?=fDate($g['fecha'])?></td>
        <td><?=xe($catLabels[$g['categoria']]??$g['categoria'])?></td>
        <td><?=xe(substr($g['concepto'],0,40))?></td>
        <td><?=xe(substr($g['proveedor']??'',0,20))?></td>
        <td class="text-right"><?=f2($g['base_imponible'])?> €</td>
        <td class="text-right"><?=$g['iva_porcentaje']?>%</td>
        <td class="text-right fw"><?=f2($g['total'])?> €</td>
        <td><?=$g['deducible']?'<span class="badge badge-green">Sí</span>':'<span class="badge badge-red">No</span>'?></td>
      </tr>
    <?php endforeach;?>
    </tbody>
  </table>
  <?php endif;?>
</div>

<!-- Ingresos extracontables -->
<?php if(!empty($ingresosExtra)):?>
<div class="section">
  <h2>Ingresos Extracontables</h2>
  <table>
    <thead><tr><th>Fecha</th><th>Concepto</th><th>Referencia</th><th class="text-right">Total</th></tr></thead>
    <tbody>
    <?php foreach($ingresosExtra as $i):?>
      <tr>
        <td><?=fDate($i['fecha'])?></td>
        <td><?=xe($i['concepto'])?></td>
        <td><?=xe($i['referencia']??'-')?></td>
        <td class="text-right fw"><?=f2($i['total'])?> €</td>
      </tr>
    <?php endforeach;?>
    </tbody>
    <tfoot>
      <tr style="background:#f0f0f0">
        <td colspan="3" class="fw text-right">TOTAL EXTRACONTABLE</td>
        <td class="text-right fw" style="color:#27ae60"><?=f2($totalExtra)?> €</td>
      </tr>
    </tfoot>
  </table>
</div>
<?php endif;?>

<div class="footer">
  <p>Balance generado el <?=xe($fechaHoy)?> · <?=xe($emp['company_name']??'CookinUp')?></p>
  <div style="display:flex;align-items:center;gap:6px;">
    <img src="<?=xe($logoSymbio)?>" alt="Symbio">
    <p>Powered by Symbio</p>
  </div>
</div>

</body>
</html>
