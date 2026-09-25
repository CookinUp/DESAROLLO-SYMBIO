<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??0);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);

$f=Database::get("SELECT f.*,bc.name as bc_name,bc.nif as bc_nif,bc.address as bc_address,bc.city as bc_city,bc.phone as bc_phone,bc.email as bc_email,r.name as rest_name FROM consultoria_facturas f LEFT JOIN business_clients bc ON f.business_client_id=bc.id LEFT JOIN restaurants r ON f.restaurant_id=r.id WHERE f.id=? AND f.client_id=? AND f.is_active=1",[$id,$clientId]);
if(!$f)Response::notFound('Factura no encontrada');

$albaranes=Database::all("SELECT * FROM consultoria_albaranes WHERE factura_id=? AND client_id=?",[$id,$clientId]);

try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronomicos','tax_id'=>'','address'=>'','phone'=>'','email'=>'admin@cookinup.es'];

try{$adminUser=Database::get("SELECT u.first_name,u.last_name,u.email,u.avatar_url,u.phone,c.company_name as client_company,c.tax_id as client_tax_id,c.address as client_address,c.city as client_city,c.phone as client_phone,c.logo_url as client_logo FROM users u LEFT JOIN clients c ON u.client_id=c.id WHERE u.client_id=? AND u.role='admin' LIMIT 1",[$clientId]);}catch(Exception $e){$adminUser=null;}
$adminName=$adminUser?trim(($adminUser['first_name']??'').' '.($adminUser['last_name']??'')):($emp['company_name']??'');
$adminCompany=$adminUser?($adminUser['client_company']??$adminName):$adminName;
$adminLogo=$adminUser?($adminUser['client_logo']??''):'';

function xe($v){return html_entity_decode((string)$v,ENT_QUOTES|ENT_HTML5,'UTF-8');}
function f2($v){return number_format((float)$v,2,',','.');}

$fechaHoy=date('d/m/Y');
$fechaFac=$f['fecha']?date('d/m/Y',strtotime($f['fecha'])):$fechaHoy;
$fechaVenc=$f['fecha_vencimiento']?date('d/m/Y',strtotime($f['fecha_vencimiento'])):'-';
$fechaPago=$f['fecha_pago']?date('d/m/Y',strtotime($f['fecha_pago'])):null;

$esRectificativa=str_starts_with($f['numero']??'','RECT-');
$estadoBadge=['pendiente'=>['#e67e22','Pendiente'],'pagada'=>['#27ae60','Pagada'],'vencida'=>['#c0392b','Vencida'],'cancelada'=>['#888','Cancelada'],'anulada'=>['#888','Anulada']];
[$estColor,$estLabel]=$estadoBadge[$f['estado']]??['#888',$f['estado']];

// Filas albaranes
$rowsAlb='';
foreach($albaranes as $i=>$a){
    $bg=$i%2===0?'background:#fafafa':'';
    $rowsAlb.="<tr style='$bg'>
        <td>".xe($a['numero'])."</td>
        <td>".($a['fecha']?date('d/m/Y',strtotime($a['fecha'])):'-')."</td>
        <td>".xe($a['descripcion']??'')."</td>
        <td style='text-align:right;font-weight:600'>".f2($a['subtotal'])." &euro;</td>
    </tr>";
}

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Factura <?=xe($f['numero'])?></title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:13px;color:#1a1a1a;background:#fff;padding:30px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:16px;margin-bottom:20px;}
.logo img{height:40px;object-fit:contain;}
.doc-info{text-align:right;}
.doc-info h1{font-size:22px;font-weight:700;color:#1a1a1a;}
.doc-info .numero{font-size:14px;color:#c0392b;font-weight:700;margin-top:4px;}
.doc-info .fecha{font-size:10px;color:#888;margin-top:2px;}
.parties{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px;}
.party{background:#f9f6f3;border-radius:8px;padding:14px;}
.party h3{font-size:10px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;border-bottom:1px solid #e8ddd4;padding-bottom:4px;}
.party p{font-size:10px;color:#333;line-height:1.7;}
.party .name{font-size:12px;font-weight:700;color:#1a1a1a;margin-bottom:4px;}
.section{margin-bottom:20px;}
.section h2{font-size:11px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #eee;padding-bottom:4px;margin-bottom:10px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:6px 8px;text-align:left;font-size:9px;text-transform:uppercase;}
td{padding:5px 8px;border-bottom:1px solid #f0f0f0;}
.totals{margin-top:12px;display:flex;justify-content:flex-end;}
.totals-box{background:#f9f6f3;border-radius:8px;padding:14px;min-width:260px;}
.totals-row{display:flex;justify-content:space-between;padding:3px 0;font-size:10px;}
.totals-row.total{border-top:2px solid #1a1a1a;margin-top:6px;padding-top:6px;font-size:13px;font-weight:700;color:#c0392b;}
.badge{display:inline-block;padding:2px 10px;border-radius:10px;font-size:9px;font-weight:700;color:#fff;}
.paid-stamp{border:3px solid #27ae60;border-radius:8px;padding:6px 16px;color:#27ae60;font-size:14px;font-weight:700;display:inline-block;transform:rotate(-5deg);margin-top:8px;}
.info-row{display:flex;gap:20px;margin-bottom:16px;}
.info-box{background:#f9f6f3;border-radius:8px;padding:10px 14px;flex:1;}
.info-box label{font-size:9px;color:#888;text-transform:uppercase;display:block;margin-bottom:2px;}
.info-box span{font-size:11px;font-weight:600;color:#1a1a1a;}
@media print{body{padding:15px;}@page{margin:10mm;}}
</style>
</head>
<body>

<!-- CABECERA -->
<div class="header">
  <div class="logo">
    <?php if($adminLogo): ?>
      <img src="<?=xe($adminLogo)?>" alt="Logo" onerror="this.style.display='none'">
    <?php else: ?>
      <img src="https://symbio.cookinup.es/logo-cookinup.png" alt="CookinUp" onerror="this.style.display='none'">
    <?php endif; ?>
    <p style="font-size:10px;color:#888;margin-top:4px;"><?=xe($adminCompany)?></p>
  </div>
  <div class="doc-info">
    <h1><?=$esRectificativa?'FACTURA RECTIFICATIVA':'FACTURA'?></h1>
    <div class="numero"><?=xe($f['numero'])?></div>
    <?php if($esRectificativa): ?>
    <div style="font-size:9px;color:#c0392b;margin-top:2px;font-weight:600;">Documento rectificativo — importes negativos</div>
    <?php endif; ?>
    <div class="fecha">Fecha: <?=$fechaFac?></div>
    <div style="margin-top:6px;">
      <span class="badge" style="background:<?=$estColor?>"><?=$estLabel?></span>
    </div>
    <?php if($f['estado']==='pagada'): ?>
      <div class="paid-stamp">PAGADA<?=$fechaPago?' '.$fechaPago:''?></div>
    <?php endif; ?>
    <?php if($f['estado']==='anulada'): ?>
      <div class="paid-stamp" style="border-color:#c0392b;color:#c0392b;">ANULADA</div>
    <?php endif; ?>
  </div>
</div>

<!-- INFO FECHAS -->
<div class="info-row">
  <div class="info-box">
    <label>Fecha emisión</label>
    <span><?=$fechaFac?></span>
  </div>
  <div class="info-box">
    <label>Fecha vencimiento</label>
    <span><?=$fechaVenc?></span>
  </div>
  <?php if($fechaPago): ?>
  <div class="info-box">
    <label>Fecha pago</label>
    <span><?=$fechaPago?></span>
  </div>
  <?php endif; ?>
</div>

<!-- PARTES -->
<div class="parties">
  <div class="party">
    <h3>Emisor</h3>
    <p class="name"><?=xe($adminCompany)?></p>
    <?php if($adminUser&&$adminUser['client_tax_id']): ?><p>NIF/CIF: <?=xe($adminUser['client_tax_id'])?></p><?php endif; ?>
    <?php if($adminUser&&$adminUser['client_address']): ?><p><?=xe($adminUser['client_address'])?><?=$adminUser['client_city']?' · '.xe($adminUser['client_city']):'';?></p><?php endif; ?>
    <?php if($adminUser&&$adminUser['client_phone']): ?><p>Tel: <?=xe($adminUser['client_phone'])?></p><?php endif; ?>
    <?php if($adminUser&&$adminUser['email']): ?><p><?=xe($adminUser['email'])?></p><?php endif; ?>
  </div>
  <div class="party">
    <h3>Cliente</h3>
    <?php if($f['bc_name']): ?>
      <p class="name"><?=xe($f['bc_name'])?></p>
      <?php if($f['bc_nif']): ?><p>NIF/CIF: <?=xe($f['bc_nif'])?></p><?php endif; ?>
      <?php if($f['bc_address']): ?><p><?=xe($f['bc_address'])?><?=$f['bc_city']?' · '.xe($f['bc_city']):'';?></p><?php endif; ?>
      <?php if($f['bc_phone']): ?><p>Tel: <?=xe($f['bc_phone'])?></p><?php endif; ?>
      <?php if($f['bc_email']): ?><p><?=xe($f['bc_email'])?></p><?php endif; ?>
      <?php if($f['rest_name']): ?><p style="margin-top:4px;color:#c0392b;font-weight:600;">Establecimiento: <?=xe($f['rest_name'])?></p><?php endif; ?>
    <?php else: ?>
      <p style="color:#888;">Sin cliente asignado</p>
    <?php endif; ?>
  </div>
</div>

<!-- DESCRIPCION -->
<?php if($f['descripcion']): ?>
<div class="section">
  <h2>Concepto</h2>
  <p style="line-height:1.8;"><?=nl2br(xe($f['descripcion']))?></p>
</div>
<?php endif; ?>

<!-- ALBARANES INCLUIDOS -->
<?php if(!empty($albaranes)): ?>
<div class="section">
  <h2>Albaranes incluidos</h2>
  <table>
    <thead><tr><th>Nº Albarán</th><th>Fecha</th><th>Descripción</th><th style="text-align:right">Subtotal</th></tr></thead>
    <tbody><?=$rowsAlb?></tbody>
  </table>
</div>
<?php endif; ?>

<!-- TOTALES -->
<div class="totals">
  <div class="totals-box">
    <div class="totals-row"><span>Subtotal</span><span><?=f2($f['subtotal'])?> &euro;</span></div>
    <div class="totals-row"><span>IVA (<?=f2($f['iva_porcentaje'])?>%)</span><span><?=f2($f['iva_importe'])?> &euro;</span></div>
    <div class="totals-row total"><span>TOTAL</span><span><?=f2($f['total'])?> &euro;</span></div>
  </div>
</div>

<!-- NOTAS -->
<?php if($f['notas']): ?>
<div class="section" style="margin-top:20px;">
  <h2>Notas</h2>
  <p style="line-height:1.8;color:#555;"><?=nl2br(xe($f['notas']))?></p>
</div>
<?php endif; ?>

<div style="margin-top:30px;padding-top:12px;border-top:1px solid #eee;text-align:center;font-size:9px;color:#aaa;">
  Documento generado por SYMBIO &middot; <?=xe($adminCompany)?> &middot; <?=$fechaHoy?>
</div>

</body>
</html>