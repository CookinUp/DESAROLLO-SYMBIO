<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??0);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);

$p=Database::get("SELECT p.*,bc.name as bc_name,bc.nif as bc_nif,bc.address as bc_address,bc.city as bc_city,bc.phone as bc_phone,bc.email as bc_email,r.name as rest_name FROM consultoria_presupuestos p LEFT JOIN business_clients bc ON p.business_client_id=bc.id LEFT JOIN restaurants r ON p.restaurant_id=r.id WHERE p.id=? AND p.client_id=? AND p.is_active=1",[$id,$clientId]);
if(!$p)Response::notFound('Presupuesto no encontrado');

$detalle=Database::all("SELECT d.*,s.nombre as servicio_nombre FROM consultoria_presupuesto_detalle d LEFT JOIN consultoria_servicios s ON d.servicio_id=s.id WHERE d.presupuesto_id=? ORDER BY d.sort_order",[$id]);

try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronomicos','tax_id'=>'','address'=>'','phone'=>'','email'=>'admin@cookinup.es'];
// Datos del admin (cliente actual)
try{$adminUser=Database::get("SELECT u.first_name,u.last_name,u.email,u.avatar_url,u.phone,c.company_name as client_company,c.tax_id as client_tax_id,c.address as client_address,c.city as client_city,c.phone as client_phone,c.logo_url as client_logo FROM users u LEFT JOIN clients c ON u.client_id=c.id WHERE u.client_id=? AND u.role='admin' LIMIT 1",[$clientId]);}catch(Exception $e){$adminUser=null;}
$adminName=$adminUser?trim(($adminUser['first_name']??'').' '.($adminUser['last_name']??'')):($emp['company_name']??'');
$adminCompany=$adminUser?($adminUser['client_company']??$adminName):$adminName;
$adminLogo=$adminUser?($adminUser['client_logo']??''):'';
$adminAvatar=$adminUser?($adminUser['avatar_url']??''):'';

function xe($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function f2($v){return number_format((float)$v,2,',','.');}
function nl2p($v){return nl2br(xe($v));}

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$logoCookinup='https://symbio.cookinup.es/logo-cookinup.png';
$fechaHoy=date('d/m/Y');
$fechaPres=$p['fecha']?date('d/m/Y',strtotime($p['fecha'])):$fechaHoy;
$validez=$p['validez_hasta']?date('d/m/Y',strtotime($p['validez_hasta'])):'-';

// Filas detalle
$rows='';
foreach($detalle as $i=>$d){
    $bg=$i%2===0?'background:#fafafa':'';
    $rows.="<tr style='$bg'>
        <td>".xe($d['descripcion']?:$d['servicio_nombre'])."</td>
        <td style='text-align:center'>".f2($d['cantidad'])."</td>
        <td style='text-align:right'>".f2($d['precio_unitario'])." &euro;</td>
        <td style='text-align:center'>".f2($d['iva_porcentaje'])."%</td>
        <td style='text-align:right;font-weight:600'>".f2($d['total'])." &euro;</td>
    </tr>";
}

$estadoBadge=['borrador'=>['#888','Borrador'],'enviado'=>['#2980b9','Enviado'],'aceptado'=>['#27ae60','Aceptado'],'rechazado'=>['#c0392b','Rechazado'],'facturado'=>['#8e44ad','Facturado']];
[$estColor,$estLabel]=$estadoBadge[$p['estado']]??['#888',$p['estado']];

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Presupuesto <?=xe($p['numero'])?></title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:30px;}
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
.section p{font-size:10px;color:#333;line-height:1.8;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:6px 8px;text-align:left;font-size:9px;text-transform:uppercase;}
td{padding:5px 8px;border-bottom:1px solid #f0f0f0;}
.totals{margin-top:12px;display:flex;justify-content:flex-end;}
.totals-box{background:#f9f6f3;border-radius:8px;padding:14px;min-width:260px;}
.totals-row{display:flex;justify-content:space-between;padding:3px 0;font-size:10px;}
.totals-row.total{border-top:2px solid #1a1a1a;margin-top:6px;padding-top:6px;font-size:13px;font-weight:700;color:#c0392b;}
.badge{display:inline-block;padding:2px 10px;border-radius:10px;font-size:9px;font-weight:700;color:#fff;}
.footer{margin-top:24px;border-top:1px solid #eee;padding-top:10px;display:flex;justify-content:space-between;align-items:center;font-size:8px;color:#aaa;}
.footer img{height:24px;object-fit:contain;opacity:0.6;}
.validez-box{background:#fff8e1;border:1px solid #f39c12;border-radius:6px;padding:8px 12px;font-size:9px;color:#856404;margin-top:10px;}
</style>
</head>
<body>

<div class="header">
  <div class="logo" style="display:flex;align-items:center;gap:12px;">
    <?php if($adminLogo): ?>
    <img src="<?=xe($adminLogo)?>" style="height:44px;object-fit:contain;" onerror="this.style.display='none'">
    <?php elseif($adminAvatar): ?>
    <img src="<?=xe($adminAvatar)?>" style="height:44px;width:44px;border-radius:50%;object-fit:cover;" onerror="this.style.display='none'">
    <?php endif; ?>
    <div>
      <p style="font-size:13px;font-weight:700;color:#1a1a1a;"><?=xe($adminCompany)?></p>
      <?php if($adminUser&&$adminUser['client_tax_id']):?><p style="font-size:9px;color:#888;">NIF: <?=xe($adminUser['client_tax_id'])?></p><?php endif;?>
      <?php if($adminUser&&$adminUser['client_address']):?><p style="font-size:9px;color:#888;"><?=xe($adminUser['client_address'])?><?=$adminUser['client_city']?' - '.xe($adminUser['client_city']):''?></p><?php endif;?>
      <?php if($adminUser&&$adminUser['client_phone']):?><p style="font-size:9px;color:#888;">Tel: <?=xe($adminUser['client_phone'])?></p><?php endif;?>
      <?php if($adminUser&&$adminUser['email']):?><p style="font-size:9px;color:#888;"><?=xe($adminUser['email'])?></p><?php endif;?>
    </div>
  </div>
  <div class="doc-info">
    <h1>PRESUPUESTO</h1>
    <div class="numero"><?=xe($p['numero'])?></div>
    <div class="fecha">Fecha: <?=$fechaPres?></div>
    <div style="margin-top:6px;"><span class="badge" style="background:<?=$estColor?>"><?=$estLabel?></span></div>
  </div>
</div>

<div class="parties">
  <div class="party">
    <h3>Emisor</h3>
    <div class="name"><?=xe($emp['company_name'])?></div>
    <?php if($emp['tax_id']):?><p>NIF: <?=xe($emp['tax_id'])?></p><?php endif;?>
    <?php if($emp['address']):?><p><?=xe($emp['address'])?></p><?php endif;?>
    <?php if($emp['phone']):?><p>Tel: <?=xe($emp['phone'])?></p><?php endif;?>
    <?php if($emp['email']):?><p><?=xe($emp['email'])?></p><?php endif;?>
  </div>
  <div class="party">
    <h3>Cliente</h3>
    <?php if($p['bc_name']):?>
    <div class="name"><?=xe($p['bc_name'])?></div>
    <?php if($p['bc_nif']):?><p>NIF: <?=xe($p['bc_nif'])?></p><?php endif;?>
    <?php if($p['bc_address']):?><p><?=xe($p['bc_address'])?><?=$p['bc_city']?' - '.xe($p['bc_city']):''?></p><?php endif;?>
    <?php if($p['bc_phone']):?><p>Tel: <?=xe($p['bc_phone'])?></p><?php endif;?>
    <?php if($p['bc_email']):?><p><?=xe($p['bc_email'])?></p><?php endif;?>
    <?php if($p['rest_name']):?><p style="margin-top:4px;color:#c0392b;font-weight:600;">Restaurante: <?=xe($p['rest_name'])?></p><?php endif;?>
    <?php else:?><p style="color:#888;">Sin cliente asignado</p><?php endif;?>
  </div>
</div>

<div class="section">
  <h2><?=xe($p['titulo'])?></h2>
  <?php if($p['descripcion_breve']):?><p><?=nl2p($p['descripcion_breve'])?></p><?php endif;?>
</div>

<?php if($p['memoria_operaciones']):?>
<div class="section">
  <h2>Memoria de Operaciones</h2>
  <p><?=nl2p($p['memoria_operaciones'])?></p>
</div>
<?php endif;?>

<?php if($p['resumen_ejecutivo']):?>
<div class="section">
  <h2>Resumen Ejecutivo</h2>
  <p><?=nl2p($p['resumen_ejecutivo'])?></p>
</div>
<?php endif;?>

<div class="section">
  <h2>Detalle de Servicios</h2>
  <table>
    <thead><tr>
      <th>Descripcion</th>
      <th style="text-align:center;width:60px">Cant.</th>
      <th style="text-align:right;width:90px">Precio/ud</th>
      <th style="text-align:center;width:50px">IVA</th>
      <th style="text-align:right;width:90px">Total</th>
    </tr></thead>
    <tbody><?=$rows?></tbody>
  </table>
  <div class="totals">
    <div class="totals-box">
      <div class="totals-row"><span>Subtotal</span><span><?=f2($p['subtotal'])?> &euro;</span></div>
      <?php if((float)$p['iva_porcentaje']>0):?>
      <div class="totals-row"><span>IVA (<?=f2($p['iva_porcentaje'])?>%)</span><span><?=f2($p['iva_importe'])?> &euro;</span></div>
      <?php endif;?>
      <div class="totals-row total"><span>TOTAL</span><span><?=f2($p['total'])?> &euro;</span></div>
    </div>
  </div>
</div>

<?php if($p['condiciones']):?>
<div class="section">
  <h2>Condiciones</h2>
  <p><?=nl2p($p['condiciones'])?></p>
</div>
<?php endif;?>

<?php if($p['dias_trabajo']>0||$validez!=='-'):?>
<div class="validez-box">
  <?php if($p['dias_trabajo']>0):?>Dias de trabajo estimados: <strong><?=(int)$p['dias_trabajo']?></strong> &nbsp;&nbsp;<?php endif;?>
  <?php if($validez!=='-'):?>Valido hasta: <strong><?=$validez?></strong><?php endif;?>
</div>
<?php endif;?>

<?php if($p['notas']):?>
<div class="section" style="margin-top:16px;">
  <h2>Notas</h2>
  <p style="background:#f9f9f9;padding:10px;border-radius:6px;"><?=nl2p($p['notas'])?></p>
</div>
<?php endif;?>

<div class="footer">
  <span>SYMBIO by CookinUp &nbsp;&middot;&nbsp; <?=$fechaHoy?> &nbsp;&middot;&nbsp; <?=xe($p['numero'])?></span>
  <img src="<?=$logoSymbio?>" style="height:20px;opacity:0.5;" onerror="this.style.display='none'">
</div>

</body>
</html>
