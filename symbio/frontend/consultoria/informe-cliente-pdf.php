<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??0);
$bcId=(int)($_GET['business_client_id']??0);
try{$adminUser=Database::get("SELECT u.first_name,u.last_name,u.email,u.avatar_url,c.company_name as client_company,c.tax_id as client_tax_id,c.address as client_address,c.city as client_city,c.phone as client_phone,c.logo_url as client_logo FROM users u LEFT JOIN clients c ON u.client_id=c.id WHERE u.client_id=? AND u.role='admin' LIMIT 1",[$clientId]);}catch(Exception $e){$adminUser=null;}
$adminCompany=$adminUser?($adminUser['client_company']??''):($user['email']??'');
$adminLogo=$adminUser?($adminUser['client_logo']??''):'';
$adminAvatar=$adminUser?($adminUser['avatar_url']??''):'';if(!$bcId)Response::error('ID de cliente requerido',400);

try{$bc=Database::get("SELECT * FROM business_clients WHERE id=? AND client_id=?",[$bcId,$clientId]);}catch(Exception $e){$bc=null;}
if(!$bc){try{$bc=Database::get("SELECT * FROM business_clients WHERE id=?",[$bcId]);}catch(Exception $e){$bc=null;}}
if(!$bc)Response::notFound('Cliente no encontrado');

try{$presupuestos=Database::all("SELECT p.*,r.name as rest_name FROM consultoria_presupuestos p LEFT JOIN restaurants r ON p.restaurant_id=r.id WHERE p.business_client_id=? AND p.is_active=1 ORDER BY p.created_at DESC",[$bcId]);}catch(Exception $e){$presupuestos=[];}
try{$trabajos=Database::all("SELECT t.*,r.name as rest_name FROM consultoria_trabajos t LEFT JOIN restaurants r ON t.restaurant_id=r.id WHERE t.business_client_id=? ORDER BY t.fecha DESC",[$bcId]);}catch(Exception $e){$trabajos=[];}
try{$visitas=Database::all("SELECT v.*,r.name as rest_name FROM consultoria_visitas v LEFT JOIN restaurants r ON v.restaurant_id=r.id WHERE v.business_client_id=? AND v.is_active=1 ORDER BY v.fecha_visita DESC",[$bcId]);}catch(Exception $e){$visitas=[];}
try{$gastos=Database::all("SELECT * FROM consultoria_gastos WHERE business_client_id=? ORDER BY fecha DESC",[$bcId]);}catch(Exception $e){$gastos=[];}
try{$albaranes=Database::all("SELECT a.*,r.name as rest_name FROM consultoria_albaranes a LEFT JOIN restaurants r ON a.restaurant_id=r.id WHERE a.business_client_id=? ORDER BY a.fecha DESC",[$bcId]);}catch(Exception $e){$albaranes=[];}
try{$facturas=Database::all("SELECT * FROM consultoria_facturas WHERE business_client_id=? ORDER BY fecha DESC",[$bcId]);}catch(Exception $e){$facturas=[];}

try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronomicos'];

function xe($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function f2($v){return number_format((float)$v,2,',','.');}
function fd($d){return $d?date('d/m/Y',strtotime($d)):'-';}

$totalPres=array_sum(array_column($presupuestos,'total'));
$totalTrab=array_sum(array_column($trabajos,'importe_cobrado'));
$totalGast=array_sum(array_column($gastos,'importe'));
$totalFact=array_sum(array_column($facturas,'total'));

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$fechaHoy=date('d/m/Y');

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Informe Cliente - <?=xe($bc['name'])?></title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');

*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:10px;color:#1a1a1a;background:#fff;padding:24px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:12px;margin-bottom:16px;}
.header img{height:36px;object-fit:contain;}
.header h1{font-size:18px;font-weight:700;}
.header p{font-size:10px;color:#666;margin-top:2px;}
.client-card{background:#f9f6f3;border-radius:8px;padding:14px;margin-bottom:16px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;}
.client-card .field p:first-child{font-size:8px;color:#888;text-transform:uppercase;margin-bottom:2px;}
.client-card .field p:last-child{font-size:11px;font-weight:600;}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:16px;}
.kpi{background:#f9f6f3;border-radius:6px;padding:10px;text-align:center;}
.kpi .val{font-size:15px;font-weight:700;color:#c0392b;}
.kpi .lbl{font-size:8px;color:#888;text-transform:uppercase;margin-top:2px;}
.section{margin-bottom:16px;}
.section h2{font-size:10px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #eee;padding-bottom:4px;margin-bottom:8px;}
table{width:100%;border-collapse:collapse;font-size:9px;}
th{background:#1a1a1a;color:#fff;padding:4px 6px;text-align:left;font-size:8px;text-transform:uppercase;}
td{padding:3px 6px;border-bottom:1px solid #f0f0f0;}
.badge{display:inline-block;padding:1px 6px;border-radius:8px;font-size:8px;font-weight:700;color:#fff;}
.footer{margin-top:16px;border-top:1px solid #eee;padding-top:8px;display:flex;justify-content:space-between;font-size:8px;color:#aaa;}
.empty{color:#aaa;font-style:italic;padding:6px 0;}
</style>
</head>
<body>

<div class="header">
  <div>
    <?php if($adminLogo): ?><img src="<?=xe($adminLogo)?>" style="height:40px;object-fit:contain;" onerror="this.style.display='none'"><?php elseif($adminAvatar): ?><img src="<?=xe($adminAvatar)?>" style="height:40px;width:40px;border-radius:50%;object-fit:cover;" onerror="this.style.display='none'"><?php endif; ?>
    <div style="margin-left:8px;"><p style="font-size:12px;font-weight:700;"><?=xe($adminCompany)?></p></div>
    <p style="margin-top:4px;font-size:9px;color:#888"><?=xe($emp['company_name'])?></p>
  </div>
  <div style="text-align:right">
    <h1>INFORME DE CLIENTE</h1>
    <p>Generado: <?=$fechaHoy?></p>
  </div>
</div>

<div class="client-card">
  <div class="field"><p>Nombre</p><p><?=xe($bc['name'])?></p></div>
  <?php if($bc['nif']):?><div class="field"><p>NIF/CIF</p><p><?=xe($bc['nif'])?></p></div><?php endif;?>
  <?php if($bc['email']):?><div class="field"><p>Email</p><p><?=xe($bc['email'])?></p></div><?php endif;?>
  <?php if($bc['phone']):?><div class="field"><p>Telefono</p><p><?=xe($bc['phone'])?></p></div><?php endif;?>
  <?php if($bc['city']):?><div class="field"><p>Ciudad</p><p><?=xe($bc['city'])?></p></div><?php endif;?>
  <?php if($bc['notes']):?><div class="field"><p>Notas internas</p><p style='color:#c0392b;font-style:italic'>Ver seccion inferior</p></div><?php endif;?>
</div>

<div class="kpis">
  <div class="kpi"><div class="val"><?=count($presupuestos)?></div><div class="lbl">Presupuestos</div></div>
  <div class="kpi"><div class="val"><?=f2($totalPres)?> &euro;</div><div class="lbl">Total presupuestado</div></div>
  <div class="kpi"><div class="val"><?=f2($totalFact)?> &euro;</div><div class="lbl">Total facturado</div></div>
  <div class="kpi"><div class="val"><?=f2($totalGast)?> &euro;</div><div class="lbl">Gastos</div></div>
</div>

<!-- PRESUPUESTOS -->
<div class="section">
  <h2>Presupuestos (<?=count($presupuestos)?>)</h2>
  <?php if($presupuestos):?>
  <table>
    <thead><tr><th>Numero</th><th>Titulo</th><th>Fecha</th><th>Estado</th><th style="text-align:right">Total</th></tr></thead>
    <tbody>
    <?php foreach($presupuestos as $pr):
      $colors=['borrador'=>'#888','enviado'=>'#2980b9','aceptado'=>'#27ae60','rechazado'=>'#c0392b','facturado'=>'#8e44ad'];
      $c=$colors[$pr['estado']]??'#888';
    ?>
    <tr>
      <td><?=xe($pr['numero'])?></td>
      <td><?=xe($pr['titulo'])?></td>
      <td><?=fd($pr['fecha'])?></td>
      <td><span class="badge" style="background:<?=$c?>"><?=xe($pr['estado'])?></span></td>
      <td style="text-align:right;font-weight:600"><?=f2($pr['total'])?> &euro;</td>
    </tr>
    <?php endforeach;?>
    </tbody>
  </table>
  <?php else:?><p class="empty">Sin presupuestos</p><?php endif;?>
</div>

<!-- TRABAJOS -->
<div class="section">
  <h2>Trabajos realizados (<?=count($trabajos)?>)</h2>
  <?php if($trabajos):?>
  <table>
    <thead><tr><th>Fecha</th><th>Descripcion</th><th>Restaurante</th><th style="text-align:right">Importe</th><th>Estado</th></tr></thead>
    <tbody>
    <?php foreach($trabajos as $t):?>
    <tr>
      <td><?=fd($t['fecha'])?></td>
      <td><?=xe(substr($t['descripcion']??'',0,50))?></td>
      <td><?=xe($t['rest_name']??'-')?></td>
      <td style="text-align:right"><?=f2($t['importe_cobrado']??0)?> &euro;</td>
      <td><?=xe($t['estado']??'-')?></td>
    </tr>
    <?php endforeach;?>
    </tbody>
  </table>
  <?php else:?><p class="empty">Sin trabajos registrados</p><?php endif;?>
</div>

<!-- VISITAS -->
<div class="section">
  <h2>Visitas de seguimiento (<?=count($visitas)?>)</h2>
  <?php if($visitas):?>
  <table>
    <thead><tr><th>Fecha</th><th>Restaurante</th><th>Tipo</th><th>Objetivos</th></tr></thead>
    <tbody>
    <?php foreach($visitas as $v):?>
    <tr>
      <td><?=fd($v['fecha_visita']??$v['fecha']??null)?></td>
      <td><?=xe($v['rest_name']??'-')?></td>
      <td><?=xe($v['tipo_visita']??'-')?></td>
      <td><?=xe(substr($v['objetivos']??$v['observaciones']??'',0,60))?></td>
    </tr>
    <?php endforeach;?>
    </tbody>
  </table>
  <?php else:?><p class="empty">Sin visitas registradas</p><?php endif;?>
</div>

<!-- GASTOS -->
<div class="section">
  <h2>Gastos (<?=count($gastos)?>) - Total: <?=f2($totalGast)?> &euro;</h2>
  <?php if($gastos):?>
  <table>
    <thead><tr><th>Fecha</th><th>Concepto</th><th>Categoria</th><th style="text-align:right">Importe</th></tr></thead>
    <tbody>
    <?php foreach($gastos as $g):?>
    <tr>
      <td><?=fd($g['fecha'])?></td>
      <td><?=xe($g['concepto']??'')?></td>
      <td><?=xe($g['categoria']??'-')?></td>
      <td style="text-align:right"><?=f2($g['importe']??0)?> &euro;</td>
    </tr>
    <?php endforeach;?>
    </tbody>
  </table>
  <?php else:?><p class="empty">Sin gastos registrados</p><?php endif;?>
</div>

<!-- FACTURAS -->
<div class="section">
  <h2>Facturas (<?=count($facturas)?>) - Total: <?=f2($totalFact)?> &euro;</h2>
  <?php if($facturas):?>
  <table>
    <thead><tr><th>Numero</th><th>Fecha</th><th>Estado</th><th style="text-align:right">Total</th></tr></thead>
    <tbody>
    <?php foreach($facturas as $f):
      $fc=['pendiente'=>'#f39c12','pagada'=>'#27ae60','cancelada'=>'#c0392b'];
      $fc2=$fc[$f['estado']]??'#888';
    ?>
    <tr>
      <td><?=xe($f['numero']??'')?></td>
      <td><?=fd($f['fecha']??null)?></td>
      <td><span class="badge" style="background:<?=$fc2?>"><?=xe($f['estado']??'')?></span></td>
      <td style="text-align:right;font-weight:600"><?=f2($f['total']??0)?> &euro;</td>
    </tr>
    <?php endforeach;?>
    </tbody>
  </table>
  <?php else:?><p class="empty">Sin facturas</p><?php endif;?>
</div>

<?php if($bc['notes']): ?>
<div class="section" style="margin-bottom:16px;">
  <h2>Notas internas del cliente</h2>
  <div style="background:#fff8e1;border-left:4px solid #f39c12;padding:12px 16px;border-radius:0 8px 8px 0;font-size:10px;line-height:1.8;color:#333;white-space:pre-wrap;"><?=xe($bc['notes'])?></div>
</div>
<?php endif; ?>

<div class="footer">
  <span>SYMBIO by CookinUp - Informe interno - <?=$fechaHoy?></span>
  <span>Confidencial - Uso interno</span>
</div>

</body>
</html>
