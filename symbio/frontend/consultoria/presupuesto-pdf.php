<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=urldecode(getParam('token',''));
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??0);
$segments=explode('/',trim(parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH),'/'));
$id=null;
foreach($segments as $i=>$s){if($s==='presupuesto-pdf'&&isset($segments[$i+1])&&is_numeric($segments[$i+1])){$id=(int)$segments[$i+1];break;}}
if(!$id)$id=(int)($_GET['id']??0);
if(!$id)Response::error('ID requerido',400);

$p=Database::get('SELECT pr.*,bc.name as client_name,bc.logo_url as client_logo,bc.address as client_address,bc.city as client_city,bc.province as client_province,bc.postal_code as client_postal,bc.phone as client_phone,bc.email as client_email,bc.nif as client_nif,bc.website as client_website FROM consultoria_presupuestos pr LEFT JOIN business_clients bc ON pr.business_client_id=bc.id WHERE pr.id=? AND pr.client_id=? AND pr.is_active=1',[$id,$clientId]);
if(!$p)Response::notFound('Presupuesto no encontrado');

$det=Database::all('SELECT * FROM consultoria_presupuesto_detalle WHERE presupuesto_id=? ORDER BY sort_order',[$id]);

$adminUser=null;
try{
    $clientCols=[];
    try{$colRows=Database::all('SHOW COLUMNS FROM clients',[]);foreach($colRows as $cr)$clientCols[]=$cr['Field'];}catch(Exception $e){}
    $clientSelects=['c.company_name','c.logo_url as company_logo'];
    if(in_array('tax_id',$clientCols))$clientSelects[]='c.tax_id';
    if(in_array('address',$clientCols))$clientSelects[]='c.address';
    if(in_array('city',$clientCols))$clientSelects[]='c.city';
    if(in_array('province',$clientCols))$clientSelects[]='c.province';
    if(in_array('postal_code',$clientCols))$clientSelects[]='c.postal_code';
    if(in_array('country',$clientCols))$clientSelects[]='c.country';
    if(in_array('phone',$clientCols))$clientSelects[]='c.phone as company_phone';
    if(in_array('email',$clientCols))$clientSelects[]='c.email as company_email';
    if(in_array('website',$clientCols))$clientSelects[]='c.website as company_website';
    if(in_array('nombre_comercial',$clientCols))$clientSelects[]='c.nombre_comercial';
    $selectStr='u.first_name,u.last_name,u.email,u.phone,u.avatar_url,'.implode(',',$clientSelects);
    $adminUser=Database::get("SELECT $selectStr FROM users u LEFT JOIN clients c ON u.client_id=c.id WHERE u.client_id=? AND u.role='admin' LIMIT 1",[$clientId]);
}catch(Exception $e){
    try{$adminUser=Database::get("SELECT first_name,last_name,email,phone,avatar_url FROM users WHERE client_id=? AND role='admin' LIMIT 1",[$clientId]);}catch(Exception $e2){}
}

$adminLogoRaw=$adminUser['company_logo']??$adminUser['avatar_url']??'';
if($adminLogoRaw && !str_starts_with($adminLogoRaw,'http')){
    $adminLogoRaw='https://symbio.cookinup.es/uploads/'.$adminLogoRaw;
}

$nombreComercial=$adminUser['nombre_comercial']??'';
$emp=[
    'company_name'    => $nombreComercial?:($adminUser['company_name']??'CookinUp Servicios Gastronómicos'),
    'razon_social'    => $adminUser['company_name']??'CookinUp Servicios Gastronómicos',
    'tax_id'          => $adminUser['tax_id']??'',
    'address'         => $adminUser['address']??'',
    'city'            => $adminUser['city']??'',
    'province'        => $adminUser['province']??'',
    'postal_code'     => $adminUser['postal_code']??'',
    'country'         => $adminUser['country']??'',
    'phone'           => $adminUser['company_phone']??$adminUser['phone']??'',
    'email'           => $adminUser['company_email']??$adminUser['email']??'',
    'website'         => $adminUser['company_website']??'',
    'logo_url'        => $adminLogoRaw,
];

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$clientLogo=$p['client_logo']??'';
$adminLogo=$emp['logo_url']??'';

function xe($v){return html_entity_decode((string)$v,ENT_QUOTES|ENT_HTML5,'UTF-8');}
function fmtMoney($v){return number_format((float)$v,2,',','.');}
function fmtDate($d){return $d?date('d/m/Y',strtotime($d)):'';}

$fechaHoy=date('d/m/Y');
$numero=xe($p['numero']??'');
$titulo=xe($p['titulo']??'');

// Agrupar detalle por categoría
$grupos=[];
foreach($det as $d){
    $key=$d['categoria']??'';
    if(!isset($grupos[$key]))$grupos[$key]=[];
    $grupos[$key][]=$d;
}

$gruposHtml='';
$totalGeneral=0;
foreach($grupos as $catKey=>$lineas){
    $subtotalGrupo=0;
    $rowsHtml='';
    foreach($lineas as $l){
        $sub=(float)($l['subtotal']??0);
        $subtotalGrupo+=$sub;
        $totalGeneral+=$sub;
        $rowsHtml.="<tr>
            <td style='padding:6px 10px;border-bottom:1px solid #f0f0f0;font-size:12px;'>".xe($l['descripcion'])."</td>
            <td style='padding:6px 10px;border-bottom:1px solid #f0f0f0;font-size:12px;text-align:center;'>".fmtMoney($l['cantidad'])."</td>
            <td style='padding:6px 10px;border-bottom:1px solid #f0f0f0;font-size:12px;text-align:right;'>".fmtMoney($l['precio_unitario'])." &euro;</td>
            <td style='padding:6px 10px;border-bottom:1px solid #f0f0f0;font-size:12px;text-align:right;font-weight:600;'>".fmtMoney($sub)." &euro;</td>
        </tr>";
    }
    $catLabel=$catKey?xe($catKey):'Conceptos';
    $gruposHtml.="
    <tr><td colspan='4' style='background:#1a1a1a;color:#fff;padding:7px 10px;font-size:12px;font-weight:700;letter-spacing:0.5px;'>$catLabel</td></tr>
    $rowsHtml
    <tr><td colspan='3' style='padding:5px 10px;text-align:right;font-size:12px;color:#888;font-style:italic;'>Subtotal</td><td style='padding:5px 10px;text-align:right;font-size:12px;font-weight:600;color:#c0392b;'>".fmtMoney($subtotalGrupo)." &euro;</td></tr>";
}

$iva=(float)($p['iva_porcentaje']??21);
$ivaImporte=(float)($p['iva_importe']??($totalGeneral*$iva/100));
$total=(float)($p['total']??($totalGeneral+$ivaImporte));

// Alcance como lista
$alcanceHtml='';
if($p['alcance_servicio']){
    $lines=array_filter(explode("\n",$p['alcance_servicio']));
    foreach($lines as $l){
        $l=trim($l,'•- ');
        if($l)$alcanceHtml.="<li style='margin-bottom:5px;'>".xe($l)."</li>";
    }
    if($alcanceHtml)$alcanceHtml="<ul style='padding-left:18px;'>$alcanceHtml</ul>";
}

// Condiciones estructuradas
$condHtml='';
$condFields=[
    'condiciones_pago'=>'Condiciones de pago',
    'condiciones_calendario'=>'Calendario de ejecución',
    'condiciones_modificaciones'=>'Revisiones y modificaciones',
    'condiciones_validez'=>'Validez del presupuesto',
    'condiciones_garantia'=>'Garantía y seguimiento',
];
foreach($condFields as $field=>$label){
    if(!empty($p[$field])){
        $condHtml.="<tr>
            <td style='padding:8px 10px;border-bottom:1px solid #f0f0f0;font-size:12px;font-weight:600;color:#1a1a1a;width:35%;'>$label</td>
            <td style='padding:8px 10px;border-bottom:1px solid #f0f0f0;font-size:12px;color:#444;'>".xe($p[$field])."</td>
        </tr>";
    }
}

function pageHeader($adminLogo, $clientLogo, $emp, $numero, $fechaHoy){
    $xe = fn($v) => htmlspecialchars((string)$v, ENT_QUOTES, 'UTF-8');
    $adminLogoHtml = $adminLogo
        ? "<img src='".$xe($adminLogo)."' style='height:32px;object-fit:contain;' onerror=\"this.style.display='none'\" alt='Empresa'>"
        : "<span style='font-size:13px;font-weight:700;color:#1a1a1a;'>".$xe($emp['company_name'])."</span>";
    $clientLogoHtml = $clientLogo
        ? "<img src='".$xe($clientLogo)."' style='height:28px;object-fit:contain;' onerror=\"this.style.display='none'\" alt='Cliente'>"
        : '';
    return "
    <div style='display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #c0392b;padding-bottom:8px;margin-bottom:16px;'>
        <div style='display:flex;align-items:center;gap:12px;'>$adminLogoHtml</div>
        <div style='text-align:center;font-size:11px;color:#888;'>
            <span style='font-weight:600;color:#1a1a1a;'>".$xe($numero)."</span> &middot; ".$fechaHoy."
        </div>
        <div style='display:flex;align-items:center;gap:8px;'>$clientLogoHtml</div>
    </div>";
}

function pageFooter($logoSymbio, $emp, $numero, $fechaHoy){
    $xe = fn($v) => htmlspecialchars((string)$v, ENT_QUOTES, 'UTF-8');
    return "
    <div style='border-top:1px solid #eee;padding-top:8px;display:flex;justify-content:space-between;align-items:center;font-size:10px;color:#aaa;margin-top:20px;'>
        <span>".$xe($emp['company_name'])." &middot; ".$xe($numero)." &middot; ".$fechaHoy."</span>
        <div style='display:flex;align-items:center;gap:6px;'>
            <img src='".$logoSymbio."' style='height:14px;opacity:0.5;' onerror=\"this.style.display='none'\">
            <span style='font-size:9px;color:#bbb;'>Powered by SYMBIO</span>
        </div>
    </div>";
}

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title><?=$titulo?> — <?=$numero?></title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:14px;color:#1a1a1a;background:#fff;padding:0;}
.portada{min-height:100vh;display:flex;flex-direction:column;padding:0;page-break-after:always;}
.portada-top{background:#1a1a1a;padding:32px 40px 24px;display:flex;justify-content:space-between;align-items:flex-start;}
.portada-center{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:48px 40px 32px;text-align:center;}
.portada-admin-logo{margin-bottom:32px;}
.portada-admin-logo img{height:70px;object-fit:contain;max-width:280px;}
.portada-tag{display:inline-block;background:#c0392b;color:#fff;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;padding:5px 16px;border-radius:20px;margin-bottom:20px;}
.portada-titulo{font-size:26px;font-weight:700;color:#1a1a1a;line-height:1.3;margin-bottom:10px;max-width:600px;}
.portada-subtitulo{font-size:13px;color:#666;margin-bottom:28px;max-width:500px;line-height:1.6;}
.portada-client-logo{margin-bottom:16px;}
.portada-client-logo img{height:50px;object-fit:contain;max-width:200px;}
.portada-client-info{background:#f9f6f3;border-radius:8px;padding:12px 20px;margin-bottom:20px;text-align:left;min-width:280px;max-width:400px;}
.portada-client-info .client-name{font-size:13px;font-weight:700;color:#1a1a1a;margin-bottom:4px;}
.portada-client-info .client-detail{font-size:11px;color:#666;line-height:1.7;}
.portada-meta{display:flex;gap:32px;justify-content:center;flex-wrap:wrap;margin-top:8px;}
.portada-meta-item{text-align:center;}
.portada-meta-item .lbl{font-size:10px;color:#aaa;text-transform:uppercase;letter-spacing:1px;margin-bottom:3px;}
.portada-meta-item .val{font-size:13px;font-weight:700;color:#1a1a1a;}
.portada-bottom{background:#f9f6f3;padding:20px 40px;display:flex;justify-content:space-between;align-items:center;border-top:3px solid #c0392b;}
.portada-bottom-left{font-size:12px;color:#555;line-height:1.7;}
.portada-bottom-left strong{color:#1a1a1a;font-size:12px;}
.portada-bottom-right{font-size:10px;color:#aaa;text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:4px;}
.portada-bottom-right img{height:16px;opacity:0.4;}
.page{padding:28px 36px;page-break-after:always;}
.page:last-child{page-break-after:auto;}
.section{margin-bottom:24px;}
.section-title{font-size:13px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:1px;border-bottom:2px solid #c0392b;padding-bottom:6px;margin-bottom:14px;}
.section-text{font-size:12px;line-height:1.8;color:#333;}
table{width:100%;border-collapse:collapse;}
th{background:#1a1a1a;color:#fff;padding:7px 10px;text-align:left;font-size:12px;font-weight:600;letter-spacing:0.3px;}
.totales-box{background:#f9f6f3;border-radius:8px;padding:16px;margin-top:12px;}
.totales-row{display:flex;justify-content:space-between;padding:4px 0;font-size:13px;}
.totales-row.grand{border-top:2px solid #1a1a1a;margin-top:8px;padding-top:8px;font-size:14px;font-weight:700;color:#c0392b;}
@media print{.portada{page-break-after:always;}.page{page-break-after:always;}.page:last-child{page-break-after:auto;}}
</style>
</head>
<body>

<!-- PORTADA -->
<div class="portada">
  <div class="portada-top">
    <div>
      <div style="font-size:10px;color:#888;letter-spacing:2px;text-transform:uppercase;margin-bottom:4px;">Propuesta de Servicios</div>
      <div style="font-size:12px;color:#fff;font-weight:600;"><?=$numero?></div>
    </div>
    <div style="text-align:right;font-size:11px;color:#666;">
      <?=fmtDate($p['fecha'])?><br>
      <?php if($p['validez_hasta']): ?>
      <span style="color:#888;">Válido hasta: <?=fmtDate($p['validez_hasta'])?></span>
      <?php endif; ?>
    </div>
  </div>

  <div class="portada-center">
    <div class="portada-admin-logo">
      <?php if($adminLogo): ?>
      <img src="<?=xe($adminLogo)?>" onerror="this.style.display='none'" alt="<?=xe($emp['company_name'])?>">
      <?php else: ?>
      <div style="font-size:22px;font-weight:700;color:#1a1a1a;letter-spacing:-0.5px;"><?=xe($emp['company_name'])?></div>
      <?php endif; ?>
    </div>

    <div class="portada-tag">Propuesta de Servicios</div>
    <div class="portada-titulo"><?=$titulo?></div>

    <?php if($p['descripcion_breve']): ?>
    <div class="portada-subtitulo"><?=xe($p['descripcion_breve'])?></div>
    <?php endif; ?>

    <?php if($clientLogo): ?>
    <div class="portada-client-logo">
      <img src="<?=xe($clientLogo)?>" onerror="this.style.display='none'" alt="<?=xe($p['client_name']??'')?>">
    </div>
    <?php endif; ?>

    <?php if($p['client_name']||$p['client_nif']||$p['client_address']||$p['client_email']||$p['client_website']): ?>
    <div class="portada-client-info">
      <?php if($p['client_name']): ?>
      <div class="client-name"><?=xe($p['client_name'])?></div>
      <?php endif; ?>
      <div class="client-detail">
        <?php if($p['client_nif']): ?><strong>NIF/CIF:</strong> <?=xe($p['client_nif'])?><br><?php endif; ?>
        <?php if($p['client_address']): ?>
          <?=xe($p['client_address'])?>
          <?php if($p['client_city']): ?>, <?=xe($p['client_city'])?><?php endif; ?>
          <?php if($p['client_province']): ?> (<?=xe($p['client_province'])?>)<?php endif; ?>
          <?php if($p['client_postal']): ?> <?=xe($p['client_postal'])?><?php endif; ?>
          <br>
        <?php endif; ?>
        <?php if($p['client_phone']): ?><strong>Tel:</strong> <?=xe($p['client_phone'])?><br><?php endif; ?>
        <?php if($p['client_email']): ?><strong>Email:</strong> <?=xe($p['client_email'])?><br><?php endif; ?>
        <?php if($p['client_website']): ?><strong>Web:</strong> <?=xe($p['client_website'])?><?php endif; ?>
      </div>
    </div>
    <?php endif; ?>

    <div class="portada-meta">
      <?php if($p['client_name']): ?>
      <div class="portada-meta-item">
        <div class="lbl">Cliente</div>
        <div class="val"><?=xe($p['client_name'])?></div>
      </div>
      <?php endif; ?>
      <div class="portada-meta-item">
        <div class="lbl">Fecha</div>
        <div class="val"><?=fmtDate($p['fecha'])?></div>
      </div>
      <?php if($total>0): ?>
      <div class="portada-meta-item">
        <div class="lbl">Importe total</div>
        <div class="val" style="color:#c0392b;"><?=fmtMoney($total)?> &euro;</div>
      </div>
      <?php endif; ?>
    </div>
  </div>

  <div class="portada-bottom">
    <div class="portada-bottom-left">
      <strong><?=xe($emp['company_name'])?></strong><br>
      <?php if($emp['razon_social']&&$emp['razon_social']!==$emp['company_name']): ?><span style="font-size:11px;color:#888;"><?=xe($emp['razon_social'])?></span><br><?php endif; ?>
      <?php if($emp['tax_id']): ?><?=xe($emp['tax_id'])?><br><?php endif; ?>
      <?php if($emp['address']): ?><?=xe($emp['address'])?><?=$emp['city']?' · '.xe($emp['city']):''?><?=$emp['province']?' ('.xe($emp['province']).')':''?><?=$emp['postal_code']?' '.xe($emp['postal_code']):''?><br><?php endif; ?>
      <?php if($emp['phone']): ?><?=xe($emp['phone'])?> · <?php endif; ?><?=xe($emp['email'])?>
      <?php if($emp['website']): ?><br><?=xe($emp['website'])?><?php endif; ?>
    </div>
    <div class="portada-bottom-right">
      <img src="<?=$logoSymbio?>" onerror="this.style.display='none'" alt="SYMBIO">
      <span>Powered by SYMBIO</span>
    </div>
  </div>
</div>

<!-- RESUMEN EJECUTIVO + ALCANCE -->
<?php if($p['resumen_ejecutivo']||$alcanceHtml): ?>
<div class="page">
  <?=pageHeader($adminLogo,$clientLogo,$emp,$numero,$fechaHoy)?>
  <?php if($p['resumen_ejecutivo']): ?>
  <div class="section">
    <div class="section-title">Resumen Ejecutivo</div>
    <div class="section-text"><?=nl2br(xe($p['resumen_ejecutivo']))?></div>
  </div>
  <?php endif; ?>
  <?php if($alcanceHtml): ?>
  <div class="section">
    <div class="section-title">Alcance del Servicio</div>
    <div class="section-text"><?=$alcanceHtml?></div>
  </div>
  <?php endif; ?>
  <?=pageFooter($logoSymbio,$emp,$numero,$fechaHoy)?>
</div>
<?php endif; ?>

<!-- CONTENIDO DE LA PROPUESTA -->
<?php if($p['contenido_propuesta']): ?>
<div class="page">
  <?=pageHeader($adminLogo,$clientLogo,$emp,$numero,$fechaHoy)?>
  <div class="section">
    <div class="section-title">Propuesta Detallada</div>
    <div class="section-text"><?=nl2br(xe($p['contenido_propuesta']))?></div>
  </div>
  <?=pageFooter($logoSymbio,$emp,$numero,$fechaHoy)?>
</div>
<?php endif; ?>

<!-- PROPUESTA ECONÓMICA -->
<?php if(!empty($det)): ?>
<div class="page">
  <?=pageHeader($adminLogo,$clientLogo,$emp,$numero,$fechaHoy)?>
  <div class="section">
    <div class="section-title">Propuesta Económica</div>
    <table>
      <thead>
        <tr>
          <th>Concepto</th>
          <th style="text-align:center;width:80px;">Cantidad</th>
          <th style="text-align:right;width:100px;">Precio/ud.</th>
          <th style="text-align:right;width:100px;">Importe</th>
        </tr>
      </thead>
      <tbody><?=$gruposHtml?></tbody>
    </table>
    <div class="totales-box" style="margin-top:16px;">
      <div class="totales-row"><span>Subtotal sin IVA</span><span><?=fmtMoney($totalGeneral)?> &euro;</span></div>
      <div class="totales-row"><span>IVA (<?=(int)$iva?>%)</span><span><?=fmtMoney($ivaImporte)?> &euro;</span></div>
      <div class="totales-row grand"><span>TOTAL IVA INCLUIDO</span><span><?=fmtMoney($total)?> &euro;</span></div>
    </div>
  </div>
  <?=pageFooter($logoSymbio,$emp,$numero,$fechaHoy)?>
</div>
<?php endif; ?>

<!-- CONDICIONES -->
<?php if($condHtml||$p['condiciones']): ?>
<div class="page">
  <?=pageHeader($adminLogo,$clientLogo,$emp,$numero,$fechaHoy)?>
  <div class="section">
    <div class="section-title">Condiciones del Servicio</div>
    <?php if($condHtml): ?>
    <table><tbody><?=$condHtml?></tbody></table>
    <?php endif; ?>
    <?php if($p['condiciones']): ?>
    <div class="section-text" style="margin-top:14px;"><?=nl2br(xe($p['condiciones']))?></div>
    <?php endif; ?>
  </div>

  <div style="margin-top:40px;border-top:2px solid #c0392b;padding-top:20px;display:flex;justify-content:space-between;align-items:flex-start;gap:20px;">
    <div style="flex:1;">
      <p style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">Emitido por</p>
      <p style="font-size:13px;font-weight:700;color:#1a1a1a;"><?=xe($emp['company_name'])?></p>
      <?php if($emp['razon_social']&&$emp['razon_social']!==$emp['company_name']): ?><p style="font-size:11px;color:#888;font-style:italic;"><?=xe($emp['razon_social'])?></p><?php endif; ?>
      <?php if($emp['tax_id']): ?><p style="font-size:11px;color:#888;"><?=xe($emp['tax_id'])?></p><?php endif; ?>
      <?php if($emp['address']): ?><p style="font-size:11px;color:#888;"><?=xe($emp['address'])?><?=$emp['city']?' · '.xe($emp['city']):''?><?=$emp['province']?' ('.xe($emp['province']).')':''?><?=$emp['postal_code']?' '.xe($emp['postal_code']):''?></p><?php endif; ?>
      <?php if($emp['phone']): ?><p style="font-size:12px;color:#666;margin-top:4px;"><?=xe($emp['phone'])?></p><?php endif; ?>
      <p style="font-size:12px;color:#666;"><?=xe($emp['email'])?></p>
      <?php if($emp['website']): ?><p style="font-size:11px;color:#888;"><?=xe($emp['website'])?></p><?php endif; ?>
    </div>
    <?php if($p['client_name']||$p['client_nif']||$p['client_address']||$p['client_email']||$p['client_website']): ?>
    <div style="flex:1;text-align:right;">
      <p style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">Presentado a</p>
      <?php if($clientLogo): ?>
      <img src="<?=xe($clientLogo)?>" style="height:36px;object-fit:contain;margin-bottom:6px;" onerror="this.style.display='none'">
      <?php endif; ?>
      <?php if($p['client_name']): ?><p style="font-size:13px;font-weight:700;color:#1a1a1a;"><?=xe($p['client_name'])?></p><?php endif; ?>
      <?php if($p['client_nif']): ?><p style="font-size:11px;color:#888;margin-top:3px;"><?=xe($p['client_nif'])?></p><?php endif; ?>
      <?php if($p['client_address']): ?>
        <p style="font-size:11px;color:#888;">
          <?=xe($p['client_address'])?>
          <?php if($p['client_city']): ?>, <?=xe($p['client_city'])?><?php endif; ?>
          <?php if($p['client_province']): ?> (<?=xe($p['client_province'])?>)<?php endif; ?>
          <?php if($p['client_postal']): ?> <?=xe($p['client_postal'])?><?php endif; ?>
        </p>
      <?php endif; ?>
      <?php if($p['client_phone']): ?><p style="font-size:11px;color:#888;"><?=xe($p['client_phone'])?></p><?php endif; ?>
      <?php if($p['client_email']): ?><p style="font-size:12px;color:#666;"><?=xe($p['client_email'])?></p><?php endif; ?>
      <?php if($p['client_website']): ?><p style="font-size:11px;color:#888;"><?=xe($p['client_website'])?></p><?php endif; ?>
    </div>
    <?php endif; ?>
  </div>

  <?=pageFooter($logoSymbio,$emp,$numero,$fechaHoy)?>
</div>
<?php endif; ?>

</body>
</html>