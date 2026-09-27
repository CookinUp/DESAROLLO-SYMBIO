<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
if($user['role']!=='superadmin')Response::forbidden('Solo superadmin');

$clientId=(int)getParam('client_id',0);
if(!$clientId)Response::error('client_id requerido',400);

// Datos del cliente
$client=Database::get('SELECT * FROM clients WHERE id=?',[$clientId]);
if(!$client)Response::notFound('Cliente no encontrado');

// Licencia
$license=Database::get("SELECT l.*,p.name as plan_name,p.code as plan_code,COALESCE(l.price_monthly,p.price_monthly) as price_monthly,COALESCE(l.price_yearly,p.price_yearly) as price_yearly FROM licenses l JOIN plans p ON l.plan_id=p.id WHERE l.client_id=? ORDER BY l.created_at DESC LIMIT 1",[$clientId]);

// Restaurantes
$restaurants=Database::all("SELECT * FROM restaurants WHERE client_id=? ORDER BY name",[$clientId]);

// Usuarios
$users=Database::all("SELECT u.*,r.name as restaurant_name FROM users u LEFT JOIN restaurants r ON u.restaurant_id=r.id WHERE u.client_id=? ORDER BY u.role,u.first_name",[$clientId]);

// Clientes de negocio
$businessClients=Database::all("SELECT * FROM business_clients WHERE client_id=? ORDER BY name",[$clientId]);

// Facturas
$facturas=Database::all("SELECT * FROM symbio_facturas WHERE client_id=? AND is_active=1 ORDER BY fecha DESC LIMIT 10",[$clientId]);
$totalesFac=Database::get("SELECT SUM(total) as total_facturado,SUM(CASE WHEN estado='pagada' THEN total ELSE 0 END) as cobrado,SUM(CASE WHEN estado='pendiente' THEN total ELSE 0 END) as pendiente FROM symbio_facturas WHERE client_id=? AND is_active=1",[$clientId]);

// Empresa superadmin
try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronómicos','email'=>'admin@cookinup.es'];

function xe($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function f2($v){return number_format((float)$v,2,',','.');}

$STATUS_LABELS=['active'=>'Activa','demo'=>'Demo','grace_period'=>'Gracia','suspended'=>'Suspendida','pending_verification'=>'Pendiente','cancelled'=>'Cancelada','expired'=>'Expirada'];
$STATUS_COLORS=['active'=>'#27ae60','demo'=>'#f39c12','suspended'=>'#c0392b','pending_verification'=>'#2980b9','cancelled'=>'#888','expired'=>'#888'];

$licStatus=$license?($STATUS_LABELS[$license['status']]??$license['status']):'Sin licencia';
$licColor=$license?($STATUS_COLORS[$license['status']]??'#888'):'#888';

// Filas restaurantes
$restRows='';
foreach($restaurants as $r){
    $restRows.="<tr><td>".xe($r['name'])."</td><td>".xe($r['city']??'')."</td><td>".xe($r['phone']??'')."</td><td style='text-align:center'><span style='color:".($r['is_active']?'#27ae60':'#c0392b')."'>".($r['is_active']?'Activo':'Inactivo')."</span></td></tr>";
}

// Filas usuarios
$userRows='';
foreach($users as $u){
    $userRows.="<tr><td>".xe($u['first_name'].' '.$u['last_name'])."</td><td>".xe($u['email'])."</td><td>".xe($u['role'])."</td><td>".xe($u['restaurant_name']??'—')."</td><td style='text-align:center'><span style='color:".($u['is_active']?'#27ae60':'#c0392b')."'>".($u['is_active']?'Activo':'Inactivo')."</span></td></tr>";
}

// Filas facturas
$facRows='';
foreach($facturas as $f){
    $color=$f['estado']==='pagada'?'#27ae60':($f['estado']==='vencida'?'#c0392b':'#f39c12');
    $facRows.="<tr><td class='mono'>".xe($f['numero'])."</td><td>".xe($f['descripcion']??'')."</td><td>".xe($f['fecha']?date('d/m/Y',strtotime($f['fecha'])):'')."</td><td style='text-align:right;font-weight:600'>".f2($f['total'])." €</td><td style='text-align:center;color:$color;font-weight:600'>".xe($f['estado'])."</td><td>".xe($f['fecha_pago']?date('d/m/Y',strtotime($f['fecha_pago'])):'—')."</td></tr>";
}

// Método de pago
$payMethod=$client['payment_method']??'';
$payInfo='';
if($payMethod==='transferencia'||$payMethod==='domiciliacion'){
    if($client['iban']??'')$payInfo.="<p>IBAN: <strong>".xe($client['iban'])."</strong></p>";
    if($client['banco']??'')$payInfo.="<p>Banco: ".xe($client['banco'])."</p>";
    if($client['titular_cuenta']??'')$payInfo.="<p>Titular: ".xe($client['titular_cuenta'])."</p>";
}elseif($payMethod==='paypal'){
    if($client['iban']??'')$payInfo.="<p>PayPal: ".xe($client['iban'])."</p>";
}

header('Content-Type: text/html; charset=UTF-8');
echo "<!DOCTYPE html><html><head><meta charset='UTF-8'>
<title>Ficha Cliente: ".xe($client['company_name'])."</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');

*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:20px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:14px;margin-bottom:18px;}
.logo{font-size:22px;font-weight:700;color:#1a1a1a;}
.logo span{color:#c0392b;}
.fecha{font-size:10px;color:#888;text-align:right;}
h1{font-size:20px;font-weight:700;color:#1a1a1a;margin-bottom:4px;}
h2{font-size:13px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #eee;padding-bottom:4px;margin:16px 0 8px;}
.badge{display:inline-block;padding:2px 10px;border-radius:12px;font-size:10px;font-weight:700;color:#fff;}
.info-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 16px;margin-bottom:8px;}
.info-item{font-size:10px;}.info-item span{color:#888;}
.dark-box{background:#1a1a1a;color:#fff;border-radius:8px;padding:12px;margin-bottom:12px;}
.dark-box .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}
.dark-box .item p:first-child{color:#aaa;font-size:9px;text-transform:uppercase;}
.dark-box .item p:last-child{font-weight:700;font-size:12px;}
table{width:100%;border-collapse:collapse;font-size:10px;margin-bottom:12px;}
th{background:#1a1a1a;color:#fff;padding:5px 7px;text-align:left;font-size:9px;text-transform:uppercase;}
td{padding:4px 7px;border-bottom:1px solid #f0f0f0;}
tr:nth-child(even) td{background:#fafafa;}
.mono{font-family:monospace;}
.totales{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;}
.total-box{border-radius:8px;padding:10px;text-align:center;}
.total-box p:first-child{font-size:9px;font-weight:600;text-transform:uppercase;}
.total-box p:last-child{font-size:14px;font-weight:700;}
.footer{margin-top:20px;border-top:1px solid #eee;padding-top:10px;text-align:center;font-size:9px;color:#888;}
.red-bar{height:3px;background:#c0392b;margin-bottom:20px;}
</style></head><body>
<div class='red-bar'></div>
<div class='header'>
  <div>
    <div class='logo'>SYMBIO <span>by CookinUp</span></div>
    <p style='font-size:10px;color:#888;margin-top:2px;'>Ficha de cliente</p>
  </div>
  <div class='fecha'>
    <p style='font-size:14px;font-weight:700;'>".xe($client['company_name'])."</p>
    <p>Generado: ".date('d/m/Y H:i')."</p>
    <p>".xe($emp['company_name'])."</p>
  </div>
</div>

<h2>📋 Datos del cliente</h2>
<div class='info-grid'>
  <div class='info-item'><span>Empresa:</span> <strong>".xe($client['company_name'])."</strong></div>
  ".($client['nombre_comercial']?"<div class='info-item'><span>Nombre comercial:</span> ".xe($client['nombre_comercial'])."</div>":'')."
  ".($client['tax_id']?"<div class='info-item'><span>NIF/CIF:</span> ".xe($client['tax_id'])."</div>":'')."
  ".($client['email']?"<div class='info-item'><span>Email:</span> ".xe($client['email'])."</div>":'')."
  ".($client['phone']?"<div class='info-item'><span>Teléfono:</span> ".xe($client['phone'])."</div>":'')."
  ".($client['address']?"<div class='info-item'><span>Dirección:</span> ".xe($client['address'].($client['city']?', '.$client['city']:'').($client['province']?' ('.$client['province'].')':''))."</div>":'')."
</div>

".($payMethod?"<h2>💳 Método de pago</h2><div class='info-grid'><div class='info-item'><span>Método:</span> <strong>".xe(ucfirst($payMethod))."</strong></div>$payInfo</div>":'')."

".($license?"
<h2>📄 Licencia</h2>
<div class='dark-box'>
  <div class='grid'>
    <div class='item'><p>Plan</p><p>".xe($license['plan_name'])."</p></div>
    <div class='item'><p>Estado</p><p style='color:$licColor'>$licStatus</p></div>
    <div class='item'><p>Precio/mes</p><p>".((float)$license['price_monthly']>0?f2($license['price_monthly']).' €':'Coste 0')."</p></div>
    <div class='item'><p>Facturación</p><p>".($license['billing_cycle']==='yearly'?'Anual':'Mensual')."</p></div>
    <div class='item'><p>Inicio</p><p>".($license['created_at']?date('d/m/Y',strtotime($license['created_at'])):'—')."</p></div>
    <div class='item'><p>Vence</p><p>".($license['current_period_end']?date('d/m/Y',strtotime($license['current_period_end'])):'∞')."</p></div>
    <div class='item'><p>Consultoría</p><p>".($license['mod_consultoria']?'✓ Activo':'—')."</p></div>
    <div class='item'><p>APPCC Reg.</p><p>".($license['mod_appcc_registros']?'✓ Activo':'—')."</p></div>
    <div class='item'><p>Máx. restaurantes</p><p>".($license['max_restaurants']==-1?'∞':($license['max_restaurants']??'—'))."</p></div>
  </div>
</div>":'')."

".($restaurants?"
<h2>🏪 Restaurantes (".count($restaurants).")</h2>
<table><thead><tr><th>Nombre</th><th>Ciudad</th><th>Teléfono</th><th>Estado</th></tr></thead>
<tbody>$restRows</tbody></table>":'')."

<h2>👤 Usuarios (".count($users).")</h2>
<table><thead><tr><th>Nombre</th><th>Email</th><th>Rol</th><th>Restaurante</th><th>Estado</th></tr></thead>
<tbody>$userRows</tbody></table>

".($businessClients?"
<h2>🤝 Clientes de asesoría (".count($businessClients).")</h2>
<div class='info-grid'>".implode('',array_map(fn($bc)=>"<div class='info-item'><strong>".xe($bc['name'])."</strong> — ".xe($bc['email']??'')."</div>",$businessClients))."</div>":'')."

<h2>💰 Facturación</h2>
<div class='totales'>
  <div class='total-box' style='background:#dbeafe;'><p style='color:#1d4ed8;'>Total facturado</p><p style='color:#1d4ed8;'>".f2($totalesFac['total_facturado']??0)." €</p></div>
  <div class='total-box' style='background:#dcfce7;'><p style='color:#166534;'>Cobrado</p><p style='color:#166534;'>".f2($totalesFac['cobrado']??0)." €</p></div>
  <div class='total-box' style='background:#fee2e2;'><p style='color:#991b1b;'>Pendiente</p><p style='color:#991b1b;'>".f2($totalesFac['pendiente']??0)." €</p></div>
</div>
".($facRows?"<table><thead><tr><th>Nº Factura</th><th>Descripción</th><th>Fecha</th><th style='text-align:right'>Total</th><th>Estado</th><th>Fecha pago</th></tr></thead><tbody>$facRows</tbody></table>":'<p style=\"color:#888;font-size:10px;\">Sin facturas registradas</p>')."

<div class='footer'>
  <p>".xe($emp['company_name'])." · ".xe($emp['email']??'admin@cookinup.es')."</p>
  <p>Documento generado automáticamente por SYMBIO · ".date('d/m/Y H:i')."</p>
</div>
<div class='red-bar' style='margin-top:20px;margin-bottom:0;'></div>
</body></html>";
