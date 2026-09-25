<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=$_GET['token']??getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);

$id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);

$a=Database::get("SELECT a.*,bc.name as bc_name,bc.nif as bc_nif,bc.address as bc_address,bc.city as bc_city,bc.phone as bc_phone,bc.email as bc_email,r.name as r_name FROM consultoria_albaranes a LEFT JOIN business_clients bc ON a.business_client_id=bc.id LEFT JOIN restaurants r ON a.restaurant_id=r.id WHERE a.id=? AND a.client_id=? AND a.is_active=1",[$id,$clientId]);
if(!$a)Response::notFound('Albarán no encontrado');

$lineas=Database::all("SELECT * FROM consultoria_albaran_lineas WHERE albaran_id=? ORDER BY sort_order",[$id]);

try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronomicos','tax_id'=>'','address'=>'','phone'=>'','email'=>'admin@cookinup.es'];

try{$adminUser=Database::get("SELECT u.first_name,u.last_name,u.email,u.phone,c.company_name as client_company,c.tax_id as client_tax_id,c.address as client_address,c.city as client_city,c.phone as client_phone,c.logo_url as client_logo FROM users u LEFT JOIN clients c ON u.client_id=c.id WHERE u.client_id=? AND u.role='admin' LIMIT 1",[$clientId]);}catch(Exception $e){$adminUser=null;}
$adminName=$adminUser?trim(($adminUser['first_name']??'').' '.($adminUser['last_name']??'')):($emp['company_name']??'');
$adminCompany=$adminUser?($adminUser['client_company']??$adminName):$adminName;
$adminLogo=$adminUser?($adminUser['client_logo']??''):'';

function xe($v){return html_entity_decode((string)$v,ENT_QUOTES|ENT_HTML5,'UTF-8');}
function f2($v){return number_format((float)$v,2,',','.');}

$fechaHoy=date('d/m/Y');
$fechaAlb=$a['fecha']?date('d/m/Y',strtotime($a['fecha'])):$fechaHoy;

// Filas líneas
$rows='';
foreach($lineas as $i=>$l){
    $bg=$i%2===0?'background:#fafafa':'';
    $rows.="<tr style='$bg'>
        <td>".xe($l['descripcion'])."</td>
        <td style='text-align:center'>".f2($l['cantidad'])."</td>
        <td style='text-align:right'>".f2($l['precio_unitario'])." &euro;</td>
        <td style='text-align:right;font-weight:600'>".f2($l['subtotal'])." &euro;</td>
    </tr>";
}
if(!$rows){
    $rows="<tr><td colspan='4' style='text-align:center;color:#aaa;padding:12px;'>".xe($a['descripcion']??'Sin líneas de detalle')."</td></tr>";
}

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Albarán <?=xe($a['numero'])?></title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:13px;color:#1a1a1a;background:#fff;padding:30px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:16px;margin-bottom:20px;}
.logo img{height:40px;object-fit:contain;}
.logo p{font-size:10px;color:#888;margin-top:4px;}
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
.totals-box{background:#f9f6f3;border-radius:8px;padding:14px;min-width:240px;}
.totals-row{display:flex;justify-content:space-between;padding:3px 0;font-size:10px;}
.totals-row.total{border-top:2px solid #1a1a1a;margin-top:6px;padding-top:6px;font-size:13px;font-weight:700;color:#c0392b;}
.badge-facturado{display:inline-block;background:#27ae60;color:#fff;font-size:9px;font-weight:700;padding:2px 10px;border-radius:10px;}
.badge-pendiente{display:inline-block;background:#e67e22;color:#fff;font-size:9px;font-weight:700;padding:2px 10px;border-radius:10px;}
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
    <p><?=xe($adminCompany)?></p>
  </div>
  <div class="doc-info">
    <h1>ALBARÁN</h1>
    <div class="numero"><?=xe($a['numero'])?></div>
    <div class="fecha">Fecha: <?=$fechaAlb?></div>
    <div style="margin-top:6px;">
      <?php if($a['facturado']): ?>
        <span class="badge-facturado">FACTURADO</span>
      <?php else: ?>
        <span class="badge-pendiente">PENDIENTE DE FACTURAR</span>
      <?php endif; ?>
    </div>
  </div>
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
    <?php if($a['bc_name']): ?>
      <p class="name"><?=xe($a['bc_name'])?></p>
      <?php if($a['bc_nif']): ?><p>NIF/CIF: <?=xe($a['bc_nif'])?></p><?php endif; ?>
      <?php if($a['bc_address']): ?><p><?=xe($a['bc_address'])?><?=$a['bc_city']?' · '.xe($a['bc_city']):'';?></p><?php endif; ?>
      <?php if($a['bc_phone']): ?><p>Tel: <?=xe($a['bc_phone'])?></p><?php endif; ?>
      <?php if($a['bc_email']): ?><p><?=xe($a['bc_email'])?></p><?php endif; ?>
      <?php if($a['r_name']): ?><p style="margin-top:4px;color:#c0392b;font-weight:600;">Establecimiento: <?=xe($a['r_name'])?></p><?php endif; ?>
    <?php else: ?>
      <p style="color:#888;">Sin cliente asignado</p>
    <?php endif; ?>
  </div>
</div>

<!-- DESCRIPCION GENERAL -->
<?php if($a['descripcion']): ?>
<div class="section">
  <h2>Descripción</h2>
  <p style="line-height:1.8;background:#fafafa;padding:10px 14px;border-radius:6px;"><?=nl2br(xe($a['descripcion']))?></p>
</div>
<?php endif; ?>

<!-- LÍNEAS -->
<div class="section">
  <h2>Detalle de servicios</h2>
  <table>
    <thead><tr><th>Descripción</th><th style="text-align:center;width:70px">Cant.</th><th style="text-align:right;width:100px">Precio/ud</th><th style="text-align:right;width:100px">Subtotal</th></tr></thead>
    <tbody><?=$rows?></tbody>
  </table>
</div>

<!-- TOTALES -->
<div class="totals">
  <div class="totals-box">
    <div class="totals-row"><span>Subtotal</span><span><?=f2($a['subtotal'])?> &euro;</span></div>
    <div class="totals-row"><span>IVA (<?=f2($a['iva_porcentaje'])?>%)</span><span><?=f2($a['iva_importe'])?> &euro;</span></div>
    <div class="totals-row total"><span>TOTAL</span><span><?=f2($a['total'])?> &euro;</span></div>
  </div>
</div>

<!-- NOTAS -->
<?php if($a['notas']): ?>
<div class="section" style="margin-top:20px;">
  <h2>Notas</h2>
  <p style="line-height:1.8;color:#555;background:#fafafa;padding:10px 14px;border-radius:6px;"><?=nl2br(xe($a['notas']))?></p>
</div>
<?php endif; ?>

<div style="margin-top:30px;padding-top:12px;border-top:1px solid #eee;text-align:center;font-size:9px;color:#aaa;">
  Documento generado por SYMBIO &middot; <?=xe($adminCompany)?> &middot; <?=$fechaHoy?>
</div>

</body>
</html>