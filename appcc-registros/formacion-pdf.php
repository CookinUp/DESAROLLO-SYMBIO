<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=$_GET['token']??getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??0);

$id=(int)($_GET['id']??0);
if(!$id)Response::error('ID requerido',400);

$r=Database::get("SELECT ar.*,ae.nombre as equipo_nombre,ae.tipo as equipo_tipo,
    r.name as restaurant_name,r.logo_url as restaurant_logo,r.business_client_id,
    COALESCE(NULLIF(ar.firmado_por_nombre,''),CONCAT(u.first_name,' ',u.last_name),'-') as firmado_por_nombre_real
    FROM appcc_registros ar
    JOIN appcc_equipos ae ON ar.equipo_id=ae.id
    JOIN restaurants r ON ar.restaurant_id=r.id
    LEFT JOIN users u ON ar.firmado_por_id=u.id
    WHERE ar.id=? AND ar.client_id=?",[$id,$clientId]);
if(!$r)Response::notFound('Registro no encontrado');

// Datos del business client (empresa principal)
$bcNombre='';$bcLogo='';$bcNif='';$bcAddress='';
if(!empty($r['business_client_id'])){
    try{
        $bc=Database::get('SELECT name,logo_url,nif,address,city FROM business_clients WHERE id=?',[$r['business_client_id']]);
        if($bc){
            $bcNombre=$bc['name']??'';
            $bcLogo=$bc['logo_url']??'';
            $bcNif=$bc['nif']??'';
            $bcAddress=trim(($bc['address']??'').($bc['city']?' - '.($bc['city']??''):''));
        }
    }catch(Exception $e){}
}

// Logo del restaurante
$restLogo=$r['restaurant_logo']??'';

// Datos del admin (para logo empresa consultora si no hay BC)
try{$adminUser=Database::get("SELECT c.company_name,c.nombre_comercial,c.logo_url,c.tax_id FROM users u LEFT JOIN clients c ON u.client_id=c.id WHERE u.client_id=? AND u.role='admin' LIMIT 1",[$clientId]);}catch(Exception $e){$adminUser=null;}
$adminCompany=$adminUser?($adminUser['nombre_comercial']??$adminUser['company_name']??''):'';
$adminLogo=$adminUser?($adminUser['logo_url']??''):'';
if($adminLogo&&!str_starts_with($adminLogo,'http'))$adminLogo='https://symbio.cookinup.es/uploads/'.$adminLogo;

function xe($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function fDate($d){return $d?date('d/m/Y',strtotime($d)):'-';}

$fechaHoy=date('d/m/Y');
$fechaFormacion=fDate($r['fecha']);
$formador=xe($r['superficie_zona']??'-');
$empresaFormador=xe($r['punto_medicion']??$adminCompany);
$formadorCif=xe($r['formador_cif']??'');
$formadorDireccion=xe($r['formador_direccion']??'');
$lugar=xe($r['metodo_limpieza']??'-');
$contenido=xe($r['verificado_por']??'-');
$firmante=xe($r['firmado_por_nombre_real']??'-');
$restaurante=xe($r['restaurant_name']??'-');

// Parsear asistentes - el campo producto_limpieza contiene JSON
$asistentes=[];
$raw=$r['producto_limpieza']??'';
if($raw&&$raw[0]==='['){
    try{$asistentes=json_decode($raw,true)??[];}catch(Exception $e){}
}
if(empty($asistentes)&&!empty($raw)){
    $asistentes=[['nombre'=>$raw,'dni'=>'','apto'=>'']];
}

$rowsAsistentes='';
foreach($asistentes as $i=>$a){
    $bg=$i%2===0?'background:#fafafa':'';
    $aptoColor=$a['apto']==='Apto'?'color:#27ae60;font-weight:700':($a['apto']==='No apto'?'color:#c0392b;font-weight:700':'color:#888');
    $aptoLabel=xe($a['apto']??'-');
    $rowsAsistentes.="<tr style='$bg'>
        <td style='padding:6px 10px;border-bottom:1px solid #f0f0f0;font-size:11px;text-align:center;'>".($i+1)."</td>
        <td style='padding:6px 10px;border-bottom:1px solid #f0f0f0;font-size:11px;font-weight:600;'>".xe($a['nombre']??'-')."</td>
        <td style='padding:6px 10px;border-bottom:1px solid #f0f0f0;font-size:11px;font-family:monospace;'>".xe($a['dni']??'-')."</td>
        <td style='padding:6px 10px;border-bottom:1px solid #f0f0f0;font-size:11px;$aptoColor'>$aptoLabel</td>
        <td style='padding:6px 10px;border-bottom:1px solid #f0f0f0;min-width:160px;font-size:9px;color:#555;'>Verificado por administrador:<br><strong><?=$firmante?></strong></td>
    </tr>";
}
if(!$rowsAsistentes){
    $rowsAsistentes="<tr><td colspan='5' style='padding:12px;text-align:center;color:#888;font-size:11px;'>Sin asistentes registrados</td></tr>";
}

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Acta de Formacion - <?=xe($r['restaurant_name']??'')?> - <?=$fechaFormacion?></title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:12px;color:#1a1a1a;background:#fff;padding:30px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:14px;margin-bottom:20px;}
.header-logos{display:flex;align-items:center;gap:12px;}
.header-logos img{height:40px;object-fit:contain;max-width:130px;}
.doc-info{text-align:right;}
.doc-info h1{font-size:20px;font-weight:700;color:#1a1a1a;}
.doc-info .sub{font-size:11px;color:#c0392b;font-weight:700;margin-top:4px;}
.doc-info .fecha{font-size:10px;color:#888;margin-top:2px;}
.info-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px;}
.info-box{background:#f9f6f3;border-radius:8px;padding:12px 16px;}
.info-box h3{font-size:9px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;border-bottom:1px solid #e8ddd4;padding-bottom:4px;}
.info-box p{font-size:11px;color:#333;line-height:1.7;}
.info-box .val{font-size:12px;font-weight:600;color:#1a1a1a;}
.section{margin-bottom:20px;}
.section h2{font-size:12px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;border-bottom:2px solid #c0392b;padding-bottom:5px;margin-bottom:12px;}
.contenido-box{background:#f9f6f3;border-radius:8px;padding:14px;font-size:12px;line-height:1.8;color:#333;min-height:60px;}
table{width:100%;border-collapse:collapse;}
th{background:#1a1a1a;color:#fff;padding:7px 10px;text-align:left;font-size:10px;font-weight:600;letter-spacing:0.3px;}
.firma-section{margin-top:30px;display:grid;grid-template-columns:1fr 1fr;gap:40px;}
.firma-box{text-align:center;}
.firma-box .linea{border-top:1px solid #1a1a1a;margin-top:50px;padding-top:6px;font-size:10px;color:#555;}
.firma-box .nombre{font-size:11px;font-weight:600;color:#1a1a1a;margin-top:2px;}
.normativa{background:#f0f7ff;border-radius:8px;padding:10px 14px;margin-bottom:20px;font-size:10px;color:#2980b9;border-left:3px solid #2980b9;}
.footer{margin-top:24px;border-top:1px solid #eee;padding-top:8px;display:flex;justify-content:space-between;align-items:center;font-size:9px;color:#aaa;}
.footer-powered{display:flex;align-items:center;gap:6px;}
.footer-powered img{height:16px;opacity:0.5;}
.footer-powered span{font-size:8px;color:#bbb;}
@media print{body{padding:15px;}@page{margin:10mm;}}
</style>
</head>
<body>

<!-- CABECERA -->
<div class="header">
  <div class="header-logos">
    <?php if($bcLogo): ?>
      <img src="<?=xe($bcLogo)?>" alt="<?=xe($bcNombre)?>" onerror="this.style.display='none'">
    <?php endif; ?>
    <?php if($restLogo): ?>
      <img src="<?=xe($restLogo)?>" alt="<?=$restaurante?>" onerror="this.style.display='none'">
    <?php endif; ?>
    <?php if(!$bcLogo&&!$restLogo&&$adminLogo): ?>
      <img src="<?=xe($adminLogo)?>" alt="<?=xe($adminCompany)?>" onerror="this.style.display='none'">
    <?php endif; ?>
    <div>
      <?php if($bcNombre): ?>
        <p style="font-size:12px;font-weight:700;color:#1a1a1a;"><?=xe($bcNombre)?></p>
      <?php endif; ?>
      <p style="font-size:10px;color:#888;"><?=$restaurante?></p>
      <?php if($adminCompany&&$adminCompany!==$bcNombre): ?>
        <p style="font-size:9px;color:#aaa;"><?=xe($adminCompany)?></p>
      <?php endif; ?>
    </div>
  </div>
  <div class="doc-info">
    <h1>ACTA DE FORMACI&Oacute;N</h1>
    <div class="sub">Registro de Formaci&oacute;n del Personal</div>
    <div class="fecha">Fecha: <?=$fechaFormacion?> &nbsp;|&nbsp; Generado: <?=$fechaHoy?></div>
  </div>
</div>

<!-- NORMATIVA -->
<div class="normativa">
  <strong>Reglamento CE 852/2004, Art. 4</strong> &mdash; Los operadores de empresas alimentarias garantizar&aacute;n que los manipuladores de alimentos dispongan de supervisi&oacute;n e instrucciones y/o formaci&oacute;n en materia de higiene alimentaria. Conservar 5 a&ntilde;os.
</div>

<!-- DATOS DE LA FORMACION -->
<div class="info-grid">
  <div class="info-box">
    <h3>Datos de la formaci&oacute;n</h3>
    <?php if($bcNombre): ?><p>Empresa: <span class="val"><?=xe($bcNombre)?></span></p><?php endif; ?>
    <p>Establecimiento: <span class="val"><?=$restaurante?></span></p>
    <p>Fecha: <span class="val"><?=$fechaFormacion?></span></p>
    <p>Lugar: <span class="val"><?=$lugar?></span></p>
    <p>Equipo / &Aacute;rea: <span class="val"><?=xe($r['equipo_nombre']??'-')?></span></p>
  </div>
  <div class="info-box">
    <h3>Formador</h3>
    <p class="val" style="font-size:14px;margin-bottom:4px;"><?=$formador?></p>
    <p style="margin-top:6px;">Empresa: <span class="val"><?=$empresaFormador?></span></p>
    <?php if($formadorCif): ?><p>NIF/CIF: <span class="val"><?=$formadorCif?></span></p><?php endif; ?>
    <?php if($formadorDireccion): ?><p><?=$formadorDireccion?></p><?php endif; ?>
    <?php if(!$formadorCif&&$bcNif): ?><p>NIF/CIF: <span class="val"><?=xe($bcNif)?></span></p><?php endif; ?>
    <?php if(!$formadorDireccion&&$bcAddress): ?><p><?=xe($bcAddress)?></p><?php endif; ?>
  </div>
</div>

<!-- CONTENIDO DE LA FORMACION -->
<div class="section">
  <h2>Contenido de la formaci&oacute;n</h2>
  <div class="contenido-box"><?=$contenido?></div>
</div>

<!-- LISTA DE ASISTENTES -->
<div class="section">
  <h2>Lista de asistentes (<?=count($asistentes)?> participante<?=count($asistentes)!==1?'s':''?>)</h2>
  <table>
    <thead>
      <tr>
        <th style="width:40px;text-align:center">N&ordm;</th>
        <th>Nombre y apellidos</th>
        <th style="width:120px">DNI / NIE</th>
        <th style="width:100px">Evaluaci&oacute;n</th>
        <th style="width:160px">Verificado por administrador</th>
      </tr>
    </thead>
    <tbody>
      <?=$rowsAsistentes?>
    </tbody>
  </table>
</div>

<!-- OBSERVACIONES -->
<?php if(!empty($r['observaciones'])): ?>
<div class="section">
  <h2>Observaciones</h2>
  <div class="contenido-box"><?=xe($r['observaciones'])?></div>
</div>
<?php endif; ?>

<!-- FIRMAS -->
<div class="firma-section">
  <div class="firma-box">
    <div class="linea">Firma del formador</div>
    <div class="nombre"><?=$formador?></div>
  </div>
  <div class="firma-box">
    <div class="linea">Firma del responsable del establecimiento</div>
    <div class="nombre"><?=$firmante?></div>
  </div>
</div>

<!-- PIE -->
<div class="footer">
  <span>Acta de Formaci&oacute;n &nbsp;|&nbsp; <?=$restaurante?> &nbsp;|&nbsp; <?=$fechaFormacion?> &nbsp;|&nbsp; CE 852/2004 Art.4</span>
  <div class="footer-powered">
    <img src="<?=$logoSymbio?>" onerror="this.style.display='none'" alt="SYMBIO">
    <span>Powered by SYMBIO</span>
  </div>
</div>

</body>
</html>
