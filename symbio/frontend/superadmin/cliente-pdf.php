<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
if($user['role']!=='superadmin')Response::forbidden('Solo superadmin');
$clientId=(int)($_GET['client_id']??0);if(!$clientId)Response::error('client_id requerido',400);

// Datos del cliente
$client=Database::get('SELECT * FROM clients WHERE id=?',[$clientId]);
if(!$client)Response::notFound('Cliente no encontrado');

// Licencia
$license=Database::get("SELECT l.*,p.name as plan_name,p.code as plan_code,
    COALESCE(l.price_monthly,p.price_monthly) as price_monthly,
    COALESCE(l.price_yearly,p.price_yearly) as price_yearly
    FROM licenses l JOIN plans p ON l.plan_id=p.id WHERE l.client_id=? ORDER BY l.created_at DESC LIMIT 1",[$clientId]);

// Usuarios
$users=Database::all("SELECT id,first_name,last_name,email,role,is_active,last_login_at,internal_notes,coste_cero FROM users WHERE client_id=? ORDER BY role,first_name",[$clientId]);

// Restaurantes
$restaurants=Database::all("SELECT name,city,province,phone,email,capacity_diners,es_temporada FROM restaurants WHERE client_id=? AND is_active=1 ORDER BY name",[$clientId]);

// Estadísticas
$stats=Database::get("SELECT
    (SELECT COUNT(*) FROM products WHERE client_id=? AND is_active=1) as productos,
    (SELECT COUNT(*) FROM suppliers WHERE client_id=? AND is_active=1) as proveedores,
    (SELECT COUNT(*) FROM base_recipes WHERE client_id=? AND is_active=1) as recetas,
    (SELECT COUNT(*) FROM fichas_tecnicas WHERE client_id=? AND is_active=1) as fichas,
    (SELECT COUNT(*) FROM cartas WHERE client_id=? AND is_active=1) as cartas",
    [$clientId,$clientId,$clientId,$clientId,$clientId]);

// Empresa emisora
$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronómicos'];

$STATUS_LABELS=['active'=>'Activa','demo'=>'Demo','grace_period'=>'Gracia','suspended'=>'Suspendida','pending_verification'=>'Pendiente','cancelled'=>'Cancelada','expired'=>'Expirada'];
$STATUS_COLORS=['active'=>'#27ae60','demo'=>'#f39c12','suspended'=>'#c0392b','pending_verification'=>'#2980b9','cancelled'=>'#888','expired'=>'#888'];
$ROLE_LABELS=['admin'=>'Administrador','chef'=>'Chef','staff'=>'Staff'];

function xe($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function f2($v){return number_format((float)$v,2,',','.');}
function fd($d){return $d?date('d/m/Y',strtotime($d)):'—';}

$licStatus=$license?($STATUS_LABELS[$license['status']]??$license['status']):'Sin licencia';
$licColor=$license?($STATUS_COLORS[$license['status']]??'#888'):'#888';
$esCoste0=$license&&(float)$license['price_monthly']===0.0;

$usersRows='';
foreach($users as $u){
    $roleLabel=$ROLE_LABELS[$u['role']]??$u['role'];
    $usersRows.="<tr>
        <td>".xe($u['first_name'].' '.$u['last_name'])."</td>
        <td style='font-size:9px;color:#666'>".xe($u['email'])."</td>
        <td>".xe($roleLabel)."</td>
        <td style='text-align:center'>".($u['is_active']?'✓':'✗')."</td>
        <td style='font-size:9px'>".fd($u['last_login_at'])."</td>
        <td style='font-size:9px;color:#666'>".xe($u['internal_notes']??'')."</td>
    </tr>";
}

$restRows='';
foreach($restaurants as $r){
    $restRows.="<tr>
        <td>".xe($r['name'])."</td>
        <td>".xe($r['city']??'').($r['province']?', '.xe($r['province']):'')."</td>
        <td style='text-align:center'>".(int)$r['capacity_diners']."</td>
        <td style='text-align:center'>".($r['es_temporada']?'Sí':'No')."</td>
        <td style='font-size:9px'>".xe($r['phone']??'')."</td>
    </tr>";
}

$fechaHoy=date('d/m/Y');
$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';

header('Content-Type: text/html; charset=UTF-8');
echo "<!DOCTYPE html><html><head><meta charset='UTF-8'>
<title>Ficha Cliente — ".xe($client['company_name'])."</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');

*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:10px;color:#1a1a1a;background:#fff;padding:20px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:12px;margin-bottom:16px;}
.header img{height:32px;object-fit:contain;}
.header h1{font-size:16px;font-weight:700;}
.section-title{font-size:10px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.8px;border-bottom:1px solid #eee;padding-bottom:4px;margin-bottom:8px;margin-top:14px;}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;}
.box{background:#f9f6f3;border-radius:6px;padding:10px;}
.box h3{font-size:9px;font-weight:700;color:#c0392b;text-transform:uppercase;margin-bottom:6px;}
.box p{font-size:10px;color:#333;line-height:1.6;}
.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:12px;}
.kpi{background:#f9f6f3;border-radius:6px;padding:6px;text-align:center;}
.kpi .val{font-size:14px;font-weight:700;}
.kpi .lbl{font-size:8px;color:#888;text-transform:uppercase;}
.lic-badge{display:inline-block;padding:2px 8px;border-radius:10px;font-size:9px;font-weight:700;color:#fff;background:$licColor;}
table{width:100%;border-collapse:collapse;font-size:9px;}
th{background:#1a1a1a;color:#fff;padding:5px 6px;text-align:left;font-size:8px;text-transform:uppercase;}
td{padding:4px 6px;border-bottom:1px solid #f0f0f0;}
tr:nth-child(even) td{background:#fafafa;}
.footer{margin-top:16px;border-top:1px solid #eee;padding-top:6px;display:flex;justify-content:space-between;font-size:8px;color:#aaa;}
.coste0{background:#dbeafe;color:#1e40af;padding:1px 6px;border-radius:10px;font-size:8px;font-weight:700;}
</style>
</head><body>

<div class='header'>
  <div>
    <img src='$logoSymbio' onerror=\"this.style.display='none'\">
    <p style='font-size:9px;color:#888;margin-top:4px'>".xe($emp['company_name'])."</p>
  </div>
  <div style='text-align:right'>
    <h1>FICHA DE CLIENTE</h1>
    <p style='font-size:10px;color:#666'>Generado: $fechaHoy</p>
    ".($esCoste0?"<span class='coste0'>COSTE 0</span>":'')."
  </div>
</div>

<div class='grid2'>
  <div class='box'>
    <h3>Datos del cliente</h3>
    <p><strong>".xe($client['company_name'])."</strong></p>
    ".($client['tax_id']?"<p>CIF/NIF: ".xe($client['tax_id'])."</p>":'')."
    ".($client['email']?"<p>".xe($client['email'])."</p>":'')."
    ".($client['phone']?"<p>".xe($client['phone'])."</p>":'')."
    ".($client['address']?"<p>".xe($client['address'])."</p>":'')."
    ".($client['city']?"<p>".xe($client['city'])."</p>":'')."
  </div>
  <div class='box'>
    <h3>Licencia activa</h3>
    ".($license?"
    <p><strong>".xe($license['plan_name'])."</strong> <span class='lic-badge'>$licStatus</span></p>
    <p>Precio: ".($esCoste0?'<strong>Coste 0</strong>':f2($license['price_monthly']).' €/mes')."</p>
    ".($license['current_period_end']?"<p>Vence: ".fd($license['current_period_end'])."</p>":'')."
    ".($license['demo_ends_at']&&$license['status']==='demo'?"<p>Demo hasta: ".fd($license['demo_ends_at'])."</p>":'')."
    ".($license['mod_consultoria']?"<p>✓ Módulo Consultoría (".f2($license['precio_consultoria']??18)." €/mes)</p>":'')."
    ".($license['notes']?"<p style='color:#888;font-size:9px;margin-top:4px'>Notas: ".xe($license['notes'])."</p>":'')."
    ":"<p style='color:#888'>Sin licencia activa</p>")."
  </div>
</div>

<div class='section-title'>Estadísticas de uso</div>
<div class='kpis'>
  <div class='kpi'><div class='val'>".count($restaurants)."</div><div class='lbl'>Restaurantes</div></div>
  <div class='kpi'><div class='val'>".count($users)."</div><div class='lbl'>Usuarios</div></div>
  <div class='kpi'><div class='val'>".($stats['productos']??0)."</div><div class='lbl'>Productos</div></div>
  <div class='kpi'><div class='val'>".($stats['recetas']??0)."</div><div class='lbl'>Recetas</div></div>
  <div class='kpi'><div class='val'>".($stats['fichas']??0)."</div><div class='lbl'>Fichas</div></div>
</div>

".($restaurants?"
<div class='section-title'>Restaurantes (".count($restaurants).")</div>
<table>
  <thead><tr><th>Nombre</th><th>Ciudad</th><th style='text-align:center'>Comensales</th><th style='text-align:center'>Temporada</th><th>Teléfono</th></tr></thead>
  <tbody>$restRows</tbody>
</table>":'')."

<div class='section-title'>Usuarios (".count($users).")</div>
<table>
  <thead><tr><th>Nombre</th><th>Email</th><th>Rol</th><th style='text-align:center'>Activo</th><th>Último acceso</th><th>Notas internas</th></tr></thead>
  <tbody>$usersRows</tbody>
</table>

<div class='footer'>
  <span>Ficha cliente: ".xe($client['company_name'])." · $fechaHoy</span>
  <span>SYMBIO by Cookin'Up · Documento interno</span>
</div>
</body></html>";
