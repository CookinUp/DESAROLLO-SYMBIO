<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
if($user['role']!=='superadmin')Response::forbidden('Solo superadmin');
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);

$p=Database::get("SELECT p.*,c.company_name,c.email as client_email,c.tax_id,c.address,c.city,c.phone FROM symbio_presupuestos p JOIN clients c ON p.client_id=c.id WHERE p.id=? AND p.is_active=1",[$id]);
if(!$p)Response::notFound('Presupuesto no encontrado');
$detalle=Database::all("SELECT * FROM symbio_presupuesto_detalle WHERE presupuesto_id=? ORDER BY sort_order",[$id]);

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronómicos','email'=>'admin@cookinup.es','website'=>'https://symbio.cookinup.es'];
$logoCookinup='https://symbio.cookinup.es/logo-cookinup.png';

function xe($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function f2($v){return number_format((float)$v,2,',','.');}

$lineasHtml='';
foreach($detalle as $d){
    $lineasHtml.="<tr>
        <td>".xe($d['descripcion'])."</td>
        <td style='text-align:center'>".f2($d['cantidad'])."</td>
        <td style='text-align:right'>".f2($d['precio_unitario'])." €</td>
        <td style='text-align:center'>".(int)$d['iva_porcentaje']."%</td>
        <td style='text-align:right;font-weight:600'>".f2($d['total'])." €</td>
    </tr>";
}

$estadoColor=['borrador'=>'#888','enviado'=>'#2980b9','aceptado'=>'#27ae60','rechazado'=>'#c0392b'][$p['estado']]??'#888';
$fechaDoc=date('d/m/Y',strtotime($p['fecha']));
$validez=$p['validez_hasta']?date('d/m/Y',strtotime($p['validez_hasta'])):'—';

header('Content-Type: text/html; charset=UTF-8');
echo "<!DOCTYPE html><html><head><meta charset='UTF-8'>
<title>Presupuesto ".xe($p['numero'])."</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');

*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:24px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:14px;margin-bottom:20px;}
.logos{display:flex;align-items:center;gap:16px;}
.logos img{height:36px;object-fit:contain;}
.doc-info{text-align:right;}
.doc-info h1{font-size:20px;font-weight:700;}
.doc-info .numero{font-size:13px;color:#c0392b;font-weight:700;}
.estado{display:inline-block;padding:2px 10px;border-radius:20px;font-size:9px;font-weight:700;color:#fff;background:$estadoColor;text-transform:uppercase;margin-top:4px;}
.parties{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px;}
.party{background:#f9f6f3;border-radius:8px;padding:12px;}
.party h3{font-size:9px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;}
.party p{font-size:10px;color:#333;line-height:1.6;}
.section-title{font-size:10px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.8px;border-bottom:1px solid #eee;padding-bottom:4px;margin-bottom:8px;margin-top:16px;}
.desc{font-size:11px;color:#333;line-height:1.75;background:#fafafa;border-radius:6px;padding:10px 14px;margin-bottom:16px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:6px 8px;text-align:left;font-size:9px;text-transform:uppercase;}
td{padding:5px 8px;border-bottom:1px solid #f0f0f0;}
tr:nth-child(even) td{background:#fafafa;}
.totals{background:#f5f0eb;border-radius:8px;padding:12px;margin-top:12px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;}
.total-item .lbl{font-size:9px;color:#888;text-transform:uppercase;}
.total-item .val{font-size:14px;font-weight:700;color:#1a1a1a;margin-top:2px;}
.total-item.main .val{font-size:18px;color:#c0392b;}
.footer{margin-top:24px;border-top:1px solid #eee;padding-top:8px;display:flex;justify-content:space-between;font-size:9px;color:#aaa;}
.conditions{font-size:10px;color:#555;line-height:1.7;margin-top:12px;padding:10px;background:#fffbf0;border-left:3px solid #f39c12;border-radius:0 6px 6px 0;}
</style>
</head><body>

<div class='header'>
  <div class='logos'>
    <img src='$logoSymbio' onerror=\"this.style.display='none'\">
    <img src='$logoCookinup' onerror=\"this.style.display='none'\">
  </div>
  <div class='doc-info'>
    <h1>PRESUPUESTO</h1>
    <div class='numero'>".xe($p['numero'])."</div>
    <div class='estado'>".xe($p['estado'])."</div>
    <p style='font-size:10px;color:#666;margin-top:4px;'>Fecha: $fechaDoc &nbsp;·&nbsp; Válido hasta: $validez</p>
  </div>
</div>

<div class='parties'>
  <div class='party'>
    <h3>Emisor</h3>
    <p><strong>".xe($emp['company_name'])."</strong></p>
    ".($emp['tax_id']?"<p>CIF/NIF: ".xe($emp['tax_id'])."</p>":'')."
    ".($emp['address']?"<p>".xe($emp['address']).", ".xe($emp['city'])."</p>":'')."
    ".($emp['phone']?"<p>".xe($emp['phone'])."</p>":'')."
    ".($emp['email']?"<p>".xe($emp['email'])."</p>":'')."
    ".($emp['website']?"<p>".xe($emp['website'])."</p>":'')."
  </div>
  <div class='party'>
    <h3>Cliente</h3>
    <p><strong>".xe($p['company_name'])."</strong></p>
    ".($p['tax_id']?"<p>CIF/NIF: ".xe($p['tax_id'])."</p>":'')."
    ".($p['client_email']?"<p>".xe($p['client_email'])."</p>":'')."
    ".($p['address']?"<p>".xe($p['address'])."</p>":'')."
    ".($p['city']?"<p>".xe($p['city'])."</p>":'')."
    ".($p['phone']?"<p>".xe($p['phone'])."</p>":'')."
  </div>
</div>

".($p['titulo']?"<div class='section-title'>".xe($p['titulo'])."</div>":'')."
".($p['descripcion']?"<div class='desc'>".nl2br(xe($p['descripcion']))."</div>":'')."

<div class='section-title'>Detalle de servicios</div>
<table>
  <thead><tr><th>Descripción</th><th style='text-align:center;width:60px'>Cant.</th><th style='text-align:right;width:90px'>Precio/ud</th><th style='text-align:center;width:50px'>IVA</th><th style='text-align:right;width:90px'>Total</th></tr></thead>
  <tbody>$lineasHtml</tbody>
</table>

<div class='totals'>
  <div class='total-item'><div class='lbl'>Subtotal</div><div class='val'>".f2($p['subtotal'])." €</div></div>
  <div class='total-item'><div class='lbl'>IVA (".f2($p['iva_porcentaje'])."%)</div><div class='val'>".f2($p['iva_importe'])." €</div></div>
  <div class='total-item main'><div class='lbl'>TOTAL</div><div class='val'>".f2($p['total'])." €</div></div>
</div>

".($p['notas']?"<div class='conditions'>".nl2br(xe($p['notas']))."</div>":'')."

<div class='footer'>
  <span>".xe($p['numero'])." · ".xe($p['company_name'])." · $fechaDoc</span>
  <span>SYMBIO by Cookin'Up · symbio.cookinup.es · admin@cookinup.es</span>
</div>
</body></html>";
