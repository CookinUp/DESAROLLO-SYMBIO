<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=$_GET['token']??getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::requireSuperAdmin();}

$clientId=getParam('client_id','');
$fechaDesde=getParam('fecha_desde','');
$fechaHasta=getParam('fecha_hasta','');
$fechaHoy=date('d/m/Y');

function xe($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function fDate($d){return $d?date('d/m/Y',strtotime($d)):'-';}
function fMoney($v){return number_format((float)$v,2,',','.').' &euro;';}

$whereF='WHERE f.is_active=1';$paramsF=[];
if($clientId){$whereF.=' AND f.client_id=?';$paramsF[]=$clientId;}
if($fechaDesde){$whereF.=' AND f.fecha>=?';$paramsF[]=$fechaDesde;}
if($fechaHasta){$whereF.=' AND f.fecha<=?';$paramsF[]=$fechaHasta;}

$facturas=Database::all("SELECT f.*,c.company_name,c.email as client_email FROM symbio_facturas f JOIN clients c ON f.client_id=c.id $whereF ORDER BY c.company_name,f.fecha DESC",$paramsF);

$totalFacturado=array_sum(array_column($facturas,'total'));
$totalCobrado=array_sum(array_map(fn($f)=>in_array($f['estado'],['pagada','cerrada'])?(float)$f['total']:0,$facturas));
$totalPendiente=array_sum(array_map(fn($f)=>$f['estado']==='pendiente'?(float)$f['total']:0,$facturas));
$totalVencido=array_sum(array_map(fn($f)=>$f['estado']==='vencida'?(float)$f['total']:0,$facturas));
$totalAnulado=array_sum(array_map(fn($f)=>$f['estado']==='anulada'?(float)$f['total']:0,$facturas));

$porCliente=[];
foreach($facturas as $f){
    $cid=$f['client_id'];
    if(!isset($porCliente[$cid])){
        $porCliente[$cid]=['nombre'=>$f['company_name'],'email'=>$f['client_email'],'facturas'=>[],'total'=>0,'cobrado'=>0,'pendiente'=>0,'vencido'=>0];
    }
    $porCliente[$cid]['facturas'][]=$f;
    $porCliente[$cid]['total']+=(float)$f['total'];
    if(in_array($f['estado'],['pagada','cerrada'])) $porCliente[$cid]['cobrado']+=(float)$f['total'];
    if($f['estado']==='pendiente') $porCliente[$cid]['pendiente']+=(float)$f['total'];
    if($f['estado']==='vencida') $porCliente[$cid]['vencido']+=(float)$f['total'];
}

try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronomicos','tax_id'=>'','address'=>'','email'=>'admin@cookinup.es'];

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$logoCookinup='https://symbio.cookinup.es/logo-cookinup.png';

$periodoLabel='';
if($fechaDesde&&$fechaHasta) $periodoLabel='Periodo: '.fDate($fechaDesde).' - '.fDate($fechaHasta);
elseif($fechaDesde) $periodoLabel='Desde: '.fDate($fechaDesde);
elseif($fechaHasta) $periodoLabel='Hasta: '.fDate($fechaHasta);
else $periodoLabel='Todos los periodos';

$clienteLabel=$clientId&&isset($porCliente[$clientId])?$porCliente[$clientId]['nombre']:'Todos los clientes';

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Informe de Facturacion SYMBIO</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:12px;color:#1a1a1a;background:#fff;padding:28px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:14px;margin-bottom:20px;}
.header-left{display:flex;align-items:center;gap:12px;}
.header-left img{height:36px;object-fit:contain;}
.doc-info{text-align:right;}
.doc-info h1{font-size:18px;font-weight:700;color:#1a1a1a;}
.doc-info .sub{font-size:11px;color:#c0392b;font-weight:700;margin-top:3px;}
.doc-info .meta{font-size:10px;color:#888;margin-top:2px;}
.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-bottom:20px;}
.kpi{background:#f9f6f3;border-radius:8px;padding:10px;text-align:center;}
.kpi .val{font-size:14px;font-weight:700;}
.kpi .lbl{font-size:9px;color:#888;text-transform:uppercase;margin-top:2px;}
.section{margin-bottom:24px;}
.section-title{font-size:13px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;border-bottom:2px solid #c0392b;padding-bottom:5px;margin-bottom:12px;}
.cliente-block{margin-bottom:16px;border:1px solid #e0e0e0;border-radius:8px;overflow:hidden;page-break-inside:avoid;}
.cliente-header{background:#1a1a1a;color:#fff;display:flex;justify-content:space-between;align-items:center;padding:6px 10px;}
.cliente-nombre{font-weight:700;font-size:11px;}
.cliente-stats{display:flex;gap:14px;font-size:9px;}
.cliente-stat .lbl{color:#aaa;}
.cliente-stat .val{font-weight:700;font-size:11px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#333;color:#fff;padding:5px 8px;text-align:left;font-size:9px;font-weight:600;}
td{padding:4px 8px;border-bottom:1px solid #f0f0f0;}
.badge{display:inline-block;padding:1px 7px;border-radius:10px;font-size:8px;font-weight:700;color:#fff;}
.badge-green{background:#27ae60;}
.badge-yellow{background:#e67e22;}
.badge-red{background:#c0392b;}
.badge-gray{background:#888;}
.totales-row td{background:#f9f6f3;font-weight:700;}
.footer{margin-top:20px;border-top:1px solid #eee;padding-top:8px;display:flex;justify-content:space-between;align-items:center;font-size:9px;color:#aaa;}
.footer-powered{display:flex;align-items:center;gap:6px;}
.footer-powered img{height:14px;opacity:0.4;}
@media print{.cliente-block{page-break-inside:avoid;}@page{margin:10mm;}}
</style>
</head>
<body>

<div class="header">
  <div class="header-left">
    <img src="<?=$logoCookinup?>" onerror="this.style.display='none'" alt="CookinUp">
    <div>
      <p style="font-size:12px;font-weight:700;"><?=xe($emp['company_name'])?></p>
      <?php if(!empty($emp['tax_id'])): ?><p style="font-size:10px;color:#888;"><?=xe($emp['tax_id'])?></p><?php endif; ?>
    </div>
  </div>
  <div class="doc-info">
    <h1>INFORME DE FACTURACI&Oacute;N</h1>
    <div class="sub"><?=xe($clienteLabel)?></div>
    <div class="meta"><?=$periodoLabel?> &nbsp;|&nbsp; Generado: <?=$fechaHoy?></div>
  </div>
</div>

<div class="kpis">
  <div class="kpi"><div class="val"><?=fMoney($totalFacturado)?></div><div class="lbl">Total facturado</div></div>
  <div class="kpi"><div class="val" style="color:#27ae60;"><?=fMoney($totalCobrado)?></div><div class="lbl">Cobrado</div></div>
  <div class="kpi"><div class="val" style="color:#e67e22;"><?=fMoney($totalPendiente)?></div><div class="lbl">Pendiente</div></div>
  <div class="kpi"><div class="val" style="color:#c0392b;"><?=fMoney($totalVencido)?></div><div class="lbl">Vencido</div></div>
  <div class="kpi"><div class="val"><?=count($facturas)?></div><div class="lbl">Facturas</div></div>
</div>

<?php if(!empty($porCliente)): ?>
<div class="section">
  <div class="section-title">Detalle por cliente</div>
  <?php foreach($porCliente as $cid=>$cli): ?>
  <div class="cliente-block">
    <div class="cliente-header">
      <div>
        <span class="cliente-nombre"><?=xe($cli['nombre'])?></span>
        <?php if($cli['email']): ?><span style="color:#aaa;margin-left:8px;font-size:9px;"><?=xe($cli['email'])?></span><?php endif; ?>
      </div>
      <div class="cliente-stats">
        <div class="cliente-stat"><div class="lbl">Facturado</div><div class="val"><?=fMoney($cli['total'])?></div></div>
        <div class="cliente-stat"><div class="lbl" style="color:#27ae60;">Cobrado</div><div class="val" style="color:#27ae60;"><?=fMoney($cli['cobrado'])?></div></div>
        <?php if($cli['pendiente']>0): ?><div class="cliente-stat"><div class="lbl" style="color:#e67e22;">Pendiente</div><div class="val" style="color:#e67e22;"><?=fMoney($cli['pendiente'])?></div></div><?php endif; ?>
        <?php if($cli['vencido']>0): ?><div class="cliente-stat"><div class="lbl" style="color:#c0392b;">Vencido</div><div class="val" style="color:#c0392b;"><?=fMoney($cli['vencido'])?></div></div><?php endif; ?>
      </div>
    </div>
    <table>
      <thead><tr><th>N&ordm;</th><th>Fecha</th><th>Vencimiento</th><th>Concepto</th><th style="text-align:right">Total</th><th>Estado</th><th>Pago</th></tr></thead>
      <tbody>
        <?php foreach($cli['facturas'] as $f):
          $ec=['pagada'=>'badge-green','cerrada'=>'badge-green','pendiente'=>'badge-yellow','vencida'=>'badge-red','anulada'=>'badge-gray','borrador'=>'badge-gray'][$f['estado']]??'badge-gray';
        ?>
        <tr>
          <td style="font-family:monospace;font-size:9px;color:#888;"><?=xe($f['numero'])?></td>
          <td><?=fDate($f['fecha'])?></td>
          <td><?=fDate($f['fecha_vencimiento'])?></td>
          <td><?=xe(substr($f['descripcion']??'',0,50))?></td>
          <td style="text-align:right;font-weight:700;color:#c0392b;"><?=fMoney($f['total'])?></td>
          <td><span class="badge <?=$ec?>"><?=xe($f['estado'])?></span></td>
          <td style="font-size:9px;color:#888;"><?=xe($f['metodo_pago']??'')?></td>
        </tr>
        <?php endforeach; ?>
        <tr class="totales-row">
          <td colspan="4" style="text-align:right;">TOTAL:</td>
          <td style="text-align:right;color:#c0392b;"><?=fMoney($cli['total'])?></td>
          <td colspan="2"></td>
        </tr>
      </tbody>
    </table>
  </div>
  <?php endforeach; ?>
</div>
<?php endif; ?>

<div class="section">
  <div class="section-title">Resumen global</div>
  <table>
    <thead><tr><th>Concepto</th><th style="text-align:right">Importe</th><th style="text-align:right">%</th></tr></thead>
    <tbody>
      <tr><td>Total facturado</td><td style="text-align:right;font-weight:700;"><?=fMoney($totalFacturado)?></td><td style="text-align:right;">100%</td></tr>
      <tr><td style="color:#27ae60;">Cobrado</td><td style="text-align:right;color:#27ae60;font-weight:700;"><?=fMoney($totalCobrado)?></td><td style="text-align:right;"><?=$totalFacturado>0?round($totalCobrado/$totalFacturado*100).'%':'0%'?></td></tr>
      <tr><td style="color:#e67e22;">Pendiente</td><td style="text-align:right;color:#e67e22;font-weight:700;"><?=fMoney($totalPendiente)?></td><td style="text-align:right;"><?=$totalFacturado>0?round($totalPendiente/$totalFacturado*100).'%':'0%'?></td></tr>
      <?php if($totalVencido>0): ?><tr><td style="color:#c0392b;">Vencido</td><td style="text-align:right;color:#c0392b;font-weight:700;"><?=fMoney($totalVencido)?></td><td style="text-align:right;"><?=$totalFacturado>0?round($totalVencido/$totalFacturado*100).'%':'0%'?></td></tr><?php endif; ?>
      <?php if($totalAnulado>0): ?><tr><td style="color:#888;">Anulado</td><td style="text-align:right;color:#888;"><?=fMoney($totalAnulado)?></td><td style="text-align:right;">-</td></tr><?php endif; ?>
    </tbody>
  </table>
</div>

<div class="footer">
  <span>SYMBIO by CookinUp &nbsp;|&nbsp; Informe de Facturacion &nbsp;|&nbsp; <?=$periodoLabel?> &nbsp;|&nbsp; <?=$fechaHoy?></span>
  <div class="footer-powered">
    <img src="<?=$logoSymbio?>" onerror="this.style.display='none'" alt="SYMBIO">
    <span>Powered by SYMBIO</span>
  </div>
</div>

</body>
</html>