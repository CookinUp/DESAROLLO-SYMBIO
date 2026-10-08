<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??0);
$bcId=(int)($_GET['business_client_id']??0);
$fechaInicio=getParam('fecha_inicio','');
$fechaFin=getParam('fecha_fin','');
if(!$bcId)Response::error('Cliente requerido',400);
if(!$fechaInicio||!$fechaFin)Response::error('Período requerido',400);

// Datos del business client
$bc=Database::get('SELECT * FROM business_clients WHERE id=? AND client_id=? AND is_active=1',[$bcId,$clientId]);
if(!$bc)Response::notFound('Cliente no encontrado');

// Datos del consultor (admin)
try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronomicos','tax_id'=>'','address'=>'','phone'=>'','email'=>'admin@cookinup.es'];

try{$adminUser=Database::get("SELECT u.first_name,u.last_name,u.email,u.phone,c.company_name as client_company,c.tax_id as client_tax_id,c.address as client_address,c.city as client_city,c.phone as client_phone,c.logo_url as client_logo,c.nombre_comercial as client_trade FROM users u LEFT JOIN clients c ON u.client_id=c.id WHERE u.client_id=? AND u.role='admin' LIMIT 1",[$clientId]);}catch(Exception $e){$adminUser=null;}
$adminName=$adminUser?trim(($adminUser['first_name']??'').' '.($adminUser['last_name']??'')):($emp['company_name']??'');
$adminCompany=$adminUser?($adminUser['client_company']??$adminName):$adminName;
$adminTradeName=$adminUser?($adminUser['client_trade']??''):'';
$adminTax=$adminUser?($adminUser['client_tax_id']??''):($emp['tax_id']??'');
$adminAddress=$adminUser?($adminUser['client_address']??''):($emp['address']??'');
$adminCity=$adminUser?($adminUser['client_city']??''):'';
$adminPhone=$adminUser?($adminUser['client_phone']??$adminUser['phone']??''):($emp['phone']??'');
$adminEmail=$adminUser?($adminUser['email']??''):($emp['email']??'');
$adminLogo=$adminUser?($adminUser['client_logo']??''):'';

// Facturas del período
$facturas=Database::all("SELECT f.*,r.name as rest_name FROM consultoria_facturas f LEFT JOIN restaurants r ON f.restaurant_id=r.id WHERE f.client_id=? AND f.business_client_id=? AND f.is_active=1 AND f.fecha>=? AND f.fecha<=? ORDER BY f.fecha",[$clientId,$bcId,$fechaInicio,$fechaFin]);

// Trabajos del período
$trabajos=Database::all("SELECT t.*,s.nombre as servicio_nombre,r.name as rest_name FROM consultoria_trabajos t LEFT JOIN consultoria_servicios s ON t.servicio_id=s.id LEFT JOIN restaurants r ON t.restaurant_id=r.id WHERE t.client_id=? AND t.business_client_id=? AND t.is_active=1 AND t.fecha>=? AND t.fecha<=? ORDER BY t.fecha",[$clientId,$bcId,$fechaInicio,$fechaFin]);

// Visitas del período
$visitas=Database::all("SELECT v.*,r.name as rest_name FROM consultoria_visitas v LEFT JOIN restaurants r ON v.restaurant_id=r.id WHERE v.client_id=? AND v.business_client_id=? AND v.is_active=1 AND v.fecha_visita>=? AND v.fecha_visita<=? ORDER BY v.fecha_visita",[$clientId,$bcId,$fechaInicio,$fechaFin]);

// Gastos del período
$gastos=Database::all("SELECT * FROM consultoria_gastos WHERE client_id=? AND business_client_id=? AND is_active=1 AND fecha>=? AND fecha<=? ORDER BY fecha",[$clientId,$bcId,$fechaInicio,$fechaFin]);

// Presupuestos activos del período
$presupuestos=Database::all("SELECT p.*,r.name as rest_name FROM consultoria_presupuestos p LEFT JOIN restaurants r ON p.restaurant_id=r.id WHERE p.client_id=? AND p.business_client_id=? AND p.is_active=1 AND p.fecha>=? AND p.fecha<=? ORDER BY p.fecha",[$clientId,$bcId,$fechaInicio,$fechaFin]);

// Cálculos resumen
$totalFacturado=array_sum(array_column($facturas,'total'));
$totalCobrado=array_sum(array_map(fn($f)=>$f['estado']==='pagada'?(float)$f['total']:0,$facturas));
$totalPendiente=$totalFacturado-$totalCobrado;
$totalGastos=array_sum(array_column($gastos,'total'));
$margenNeto=$totalFacturado-$totalGastos;
$totalTrabajos=array_sum(array_column($trabajos,'total'));

function xe($v){return html_entity_decode((string)$v,ENT_QUOTES|ENT_HTML5,'UTF-8');}
function f2($v){return number_format((float)$v,2,',','.');}
function fDate($d){return $d?date('d/m/Y',strtotime($d)):'-';}
function fTime($t){return $t?substr($t,0,5):'-';}

$fechaHoy=date('d/m/Y');
$periodoLabel=date('d/m/Y',strtotime($fechaInicio)).' — '.date('d/m/Y',strtotime($fechaFin));
$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$bcLogo=$bc['logo_url']??'';

// Estado badge
$estadoBadge=['pendiente'=>['#e67e22','Pendiente'],'pagada'=>['#27ae60','Pagada'],'vencida'=>['#c0392b','Vencida'],'borrador'=>['#888','Borrador'],'anulada'=>['#555','Anulada']];

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Cierre de Período — <?=xe($bc['name'])?></title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
<style>
*{box-sizing:border-box;margin:0;padding:0;}

body{font-family:'Josefin Sans',Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:30px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:16px;margin-bottom:20px;}
.logos{display:flex;gap:16px;align-items:center;}
.logos img{height:40px;object-fit:contain;}
.doc-info{text-align:right;}
.doc-info h1{font-size:20px;font-weight:700;color:#1a1a1a;text-transform:uppercase;letter-spacing:1px;}
.doc-info .periodo{font-size:12px;color:#c0392b;font-weight:700;margin-top:4px;}
.doc-info .fecha{font-size:10px;color:#888;margin-top:2px;}
.parties{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px;}
.party{background:#f9f6f3;border-radius:8px;padding:14px;}
.party h3{font-size:9px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;border-bottom:1px solid #e8ddd4;padding-bottom:4px;}
.party .name{font-size:12px;font-weight:700;color:#1a1a1a;margin-bottom:4px;}
.party p{font-size:10px;color:#333;line-height:1.7;}
.resumen{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:24px;}
.kpi{background:#f9f6f3;border-radius:8px;padding:12px;text-align:center;}
.kpi.red{background:#fdf0ee;}
.kpi.green{background:#edfaf1;}
.kpi label{font-size:9px;color:#888;text-transform:uppercase;letter-spacing:0.5px;display:block;margin-bottom:4px;}
.kpi .val{font-size:16px;font-weight:700;color:#1a1a1a;}
.kpi.red .val{color:#c0392b;}
.kpi.green .val{color:#27ae60;}
.section{margin-bottom:24px;}
.section h2{font-size:10px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;border-bottom:2px solid #c0392b;padding-bottom:4px;margin-bottom:10px;}
.section.empty p{color:#aaa;font-size:10px;font-style:italic;padding:8px 0;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:6px 8px;text-align:left;font-size:9px;text-transform:uppercase;letter-spacing:0.3px;}
td{padding:5px 8px;border-bottom:1px solid #f0f0f0;}
tr:nth-child(even) td{background:#fafafa;}
.text-right{text-align:right;}
.fw{font-weight:700;}
.badge{display:inline-block;padding:2px 8px;border-radius:10px;font-size:8px;font-weight:700;color:#fff;}
.margen-box{background:#1a1a1a;color:#fff;border-radius:8px;padding:16px 20px;display:flex;justify-content:space-between;align-items:center;margin-bottom:24px;}
.margen-box .label{font-size:11px;text-transform:uppercase;letter-spacing:0.5px;}
.margen-box .val{font-size:22px;font-weight:700;color:#f5f0eb;}
.footer{margin-top:30px;border-top:1px solid #eee;padding-top:12px;display:flex;justify-content:space-between;align-items:center;}
.footer img{height:24px;opacity:0.6;}
.footer p{font-size:9px;color:#aaa;}
@media print{body{padding:15px;} .section{page-break-inside:avoid;}}
</style>
</head>
<body>

<!-- CABECERA -->
<div class="header">
  <div class="logos">
    <?php if($adminLogo):?><img src="<?=xe($adminLogo)?>" alt="Logo consultor"><?php endif;?>
    <?php if($bcLogo):?><img src="<?=xe($bcLogo)?>" alt="Logo cliente"><?php endif;?>
  </div>
  <div class="doc-info">
    <h1>Informe de Cierre de Período</h1>
    <div class="periodo"><?=xe($bc['name'])?></div>
    <div class="periodo"><?=xe($periodoLabel)?></div>
    <div class="fecha">Emitido: <?=xe($fechaHoy)?></div>
  </div>
</div>

<!-- PARTES -->
<div class="parties">
  <div class="party">
    <h3>Consultor</h3>
    <div class="name"><?=xe($adminCompany)?></div>
    <?php if($adminTradeName):?><div style="font-size:10px;color:#c0392b;font-weight:600;margin-bottom:4px;"><?=xe($adminTradeName)?></div><?php endif;?>
    <p>
      <?php if($adminTax):?>CIF/NIF: <?=xe($adminTax)?><br><?php endif;?>
      <?php if($adminAddress):?><?=xe($adminAddress)?><?php if($adminCity):?>, <?=xe($adminCity)?><?php endif;?><br><?php endif;?>
      <?php if($adminPhone):?>Tel: <?=xe($adminPhone)?><br><?php endif;?>
      <?php if($adminEmail):?><?=xe($adminEmail)?><?php endif;?>
    </p>
  </div>
  <div class="party">
    <h3>Cliente</h3>
    <div class="name"><?=xe($bc['name'])?></div>
    <p>
      <?php if(!empty($bc['nif'])):?>CIF/NIF: <?=xe($bc['nif'])?><br><?php endif;?>
      <?php if(!empty($bc['address'])):?><?=xe($bc['address'])?><?php if(!empty($bc['city'])):?>, <?=xe($bc['city'])?><?php endif;?><br><?php endif;?>
      <?php if(!empty($bc['phone'])):?>Tel: <?=xe($bc['phone'])?><br><?php endif;?>
      <?php if(!empty($bc['email'])):?><?=xe($bc['email'])?><?php endif;?>
    </p>
  </div>
</div>

<!-- KPIs RESUMEN -->
<div class="resumen">
  <div class="kpi">
    <label>Total Facturado</label>
    <div class="val"><?=f2($totalFacturado)?> €</div>
  </div>
  <div class="kpi green">
    <label>Total Cobrado</label>
    <div class="val"><?=f2($totalCobrado)?> €</div>
  </div>
  <div class="kpi <?=$totalPendiente>0?'red':''?>">
    <label>Pendiente Cobro</label>
    <div class="val"><?=f2($totalPendiente)?> €</div>
  </div>
  <div class="kpi red">
    <label>Total Gastos</label>
    <div class="val"><?=f2($totalGastos)?> €</div>
  </div>
</div>

<!-- MARGEN NETO -->
<div class="margen-box">
  <span class="label">Margen Neto del Período</span>
  <span class="val"><?=f2($margenNeto)?> €</span>
</div>

<!-- FACTURAS -->
<div class="section <?=empty($facturas)?'empty':''?>">
  <h2>Facturas del Período</h2>
  <?php if(empty($facturas)):?>
    <p>Sin facturas en este período.</p>
  <?php else:?>
  <table>
    <thead><tr><th>Número</th><th>Fecha</th><th>Vencimiento</th><th>Establecimiento</th><th>Estado</th><th class="text-right">Subtotal</th><th class="text-right">IVA</th><th class="text-right">Total</th></tr></thead>
    <tbody>
    <?php foreach($facturas as $f):
      [$ec,$el]=$estadoBadge[$f['estado']]??['#888',$f['estado']];?>
      <tr>
        <td class="fw"><?=xe($f['numero'])?></td>
        <td><?=fDate($f['fecha'])?></td>
        <td><?=fDate($f['fecha_vencimiento'])?></td>
        <td><?=xe($f['rest_name']??'-')?></td>
        <td><span class="badge" style="background:<?=xe($ec)?>"><?=xe($el)?></span></td>
        <td class="text-right"><?=f2($f['subtotal'])?> €</td>
        <td class="text-right"><?=f2($f['iva_importe'])?> €</td>
        <td class="text-right fw"><?=f2($f['total'])?> €</td>
      </tr>
    <?php endforeach;?>
    </tbody>
    <tfoot>
      <tr style="background:#f0f0f0;">
        <td colspan="7" class="text-right fw">TOTAL FACTURADO</td>
        <td class="text-right fw" style="color:#c0392b"><?=f2($totalFacturado)?> €</td>
      </tr>
    </tfoot>
  </table>
  <?php endif;?>
</div>

<!-- TRABAJOS -->
<div class="section <?=empty($trabajos)?'empty':''?>">
  <h2>Trabajos Realizados</h2>
  <?php if(empty($trabajos)):?>
    <p>Sin trabajos en este período.</p>
  <?php else:?>
  <table>
    <thead><tr><th>Fecha</th><th>Servicio</th><th>Descripción</th><th>Establecimiento</th><th class="text-right">Importe</th><th>Cobrado</th></tr></thead>
    <tbody>
    <?php foreach($trabajos as $t):?>
      <tr>
        <td><?=fDate($t['fecha'])?></td>
        <td><?=xe($t['servicio_nombre']??'-')?></td>
        <td><?=xe(substr($t['descripcion']??'',0,60))?></td>
        <td><?=xe($t['rest_name']??'-')?></td>
        <td class="text-right fw"><?=f2($t['total'])?> €</td>
        <td><?=$t['cobrado']?'<span class="badge" style="background:#27ae60">Sí</span>':'<span class="badge" style="background:#e67e22">No</span>'?></td>
      </tr>
    <?php endforeach;?>
    </tbody>
    <tfoot>
      <tr style="background:#f0f0f0;">
        <td colspan="4" class="text-right fw">TOTAL TRABAJOS</td>
        <td class="text-right fw" style="color:#c0392b"><?=f2($totalTrabajos)?> €</td>
        <td></td>
      </tr>
    </tfoot>
  </table>
  <?php endif;?>
</div>

<!-- VISITAS -->
<div class="section <?=empty($visitas)?'empty':''?>">
  <h2>Visitas Realizadas</h2>
  <?php if(empty($visitas)):?>
    <p>Sin visitas en este período.</p>
  <?php else:?>
  <table>
    <thead><tr><th>Número</th><th>Fecha</th><th>Tipo</th><th>Establecimiento</th><th>Hora inicio</th><th>Hora fin</th><th>Valoración</th></tr></thead>
    <tbody>
    <?php foreach($visitas as $v):?>
      <tr>
        <td class="fw"><?=xe($v['numero'])?></td>
        <td><?=fDate($v['fecha_visita'])?></td>
        <td><?=xe($v['tipo_visita']??'-')?></td>
        <td><?=xe($v['rest_name']??'-')?></td>
        <td><?=fTime($v['hora_inicio'])?></td>
        <td><?=fTime($v['hora_fin'])?></td>
        <td><?=xe($v['valoracion']??'-')?></td>
      </tr>
    <?php endforeach;?>
    </tbody>
  </table>
  <?php endif;?>
</div>

<!-- GASTOS -->
<div class="section <?=empty($gastos)?'empty':''?>">
  <h2>Gastos del Período</h2>
  <?php if(empty($gastos)):?>
    <p>Sin gastos registrados en este período.</p>
  <?php else:?>
  <table>
    <thead><tr><th>Fecha</th><th>Concepto</th><th class="text-right">Cantidad</th><th class="text-right">Precio Unit.</th><th class="text-right">Total</th><th>Notas</th></tr></thead>
    <tbody>
    <?php foreach($gastos as $g):?>
      <tr>
        <td><?=fDate($g['fecha'])?></td>
        <td><?=xe($g['concepto'])?></td>
        <td class="text-right"><?=xe($g['cantidad'])?></td>
        <td class="text-right"><?=f2($g['precio_unitario'])?> €</td>
        <td class="text-right fw"><?=f2($g['total'])?> €</td>
        <td><?=xe(substr($g['notas']??'',0,40))?></td>
      </tr>
    <?php endforeach;?>
    </tbody>
    <tfoot>
      <tr style="background:#f0f0f0;">
        <td colspan="4" class="text-right fw">TOTAL GASTOS</td>
        <td class="text-right fw" style="color:#c0392b"><?=f2($totalGastos)?> €</td>
        <td></td>
      </tr>
    </tfoot>
  </table>
  <?php endif;?>
</div>

<!-- PRESUPUESTOS -->
<?php if(!empty($presupuestos)):?>
<div class="section">
  <h2>Presupuestos del Período</h2>
  <table>
    <thead><tr><th>Número</th><th>Fecha</th><th>Título</th><th>Establecimiento</th><th>Estado</th><th class="text-right">Total</th></tr></thead>
    <tbody>
    <?php foreach($presupuestos as $p):
      $pEstados=['pendiente'=>['#e67e22','Pendiente'],'aceptado'=>['#27ae60','Aceptado'],'rechazado'=>['#c0392b','Rechazado'],'enviado'=>['#3498db','Enviado']];
      [$pc,$pl]=$pEstados[$p['estado']]??['#888',$p['estado']];?>
      <tr>
        <td class="fw"><?=xe($p['numero'])?></td>
        <td><?=fDate($p['fecha'])?></td>
        <td><?=xe(substr($p['titulo']??'',0,50))?></td>
        <td><?=xe($p['rest_name']??'-')?></td>
        <td><span class="badge" style="background:<?=xe($pc)?>"><?=xe($pl)?></span></td>
        <td class="text-right fw"><?=f2($p['total'])?> €</td>
      </tr>
    <?php endforeach;?>
    </tbody>
  </table>
</div>
<?php endif;?>

<!-- PIE -->
<div class="footer">
  <p>Informe generado el <?=xe($fechaHoy)?> · <?=xe($adminCompany)?></p>
  <div style="display:flex;align-items:center;gap:8px;">
    <img src="<?=xe($logoSymbio)?>" alt="Symbio">
    <p>Powered by Symbio</p>
  </div>
</div>

</body>
</html>
