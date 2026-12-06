<?php
// Documento contractual imprimible. Los errores se registran en el servidor sin exponer detalles internos.
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$isSA=$user['role']==='superadmin';
$clientId=(int)($user['clientId']??$user['client_id']??0);

$id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);

if($isSA){
    $c=Database::get("SELECT sc.*,c.company_name,c.nombre_comercial,c.tax_id,c.address,c.city,c.province,c.postal_code,c.country,c.phone,c.email,c.logo_url FROM symbio_contratos sc LEFT JOIN clients c ON sc.client_id=c.id WHERE sc.id=?",[$id]);
}else{
    $c=Database::get("SELECT sc.*,c.company_name,c.nombre_comercial,c.tax_id,c.address,c.city,c.province,c.postal_code,c.country,c.phone,c.email,c.logo_url FROM symbio_contratos sc LEFT JOIN clients c ON sc.client_id=c.id WHERE sc.id=? AND sc.client_id=?",[$id,$clientId]);
}
if(!$c)Response::notFound('Contrato no encontrado');

// Datos empresa SYMBIO (superadmin)
try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronómicos','tax_id'=>'','address'=>'','city'=>'','phone'=>'','email'=>'admin@cookinup.es'];

function xec($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function fD($d){return $d?date('d/m/Y',strtotime($d)):'-';}
function fE($v){return $v!==null&&$v!==''?number_format((float)$v,2,',','.').' €':'-';}

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$clientLogo=$c['logo_url']??'';
if($clientLogo&&strpos($clientLogo,'http')!==0)$clientLogo='https://symbio.cookinup.es/uploads/'.$clientLogo;
$fechaHoy=date('d/m/Y');

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Contrato <?=xec($c['numero'])?></title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:10.5px;color:#1a1a1a;background:#fff;padding:0;}
.page{padding:32px 40px;max-width:800px;margin:0 auto;}

/* CABECERA */
.header{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:20px;border-bottom:3px solid #c0392b;margin-bottom:24px;}
.header-left img{height:36px;object-fit:contain;}
.header-left .company{font-size:11px;color:#555;margin-top:6px;line-height:1.5;}
.header-right{text-align:right;}
.contrato-num{font-size:20px;font-weight:700;color:#c0392b;}
.contrato-fecha{font-size:10px;color:#888;margin-top:4px;}
.badge-firmado{display:inline-block;background:#27ae60;color:#fff;font-size:9px;font-weight:700;padding:3px 10px;border-radius:10px;margin-top:6px;}
.badge-pendiente{display:inline-block;background:#e67e22;color:#fff;font-size:9px;font-weight:700;padding:3px 10px;border-radius:10px;margin-top:6px;}

/* PARTES */
.partes{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:24px;}
.parte{background:#f5f0eb;border-radius:8px;padding:14px;}
.parte-title{font-size:9px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:8px;}
.parte-name{font-size:13px;font-weight:700;color:#1a1a1a;margin-bottom:4px;}
.parte-data{font-size:10px;color:#555;line-height:1.7;}

/* SECCIONES */
.section{margin-bottom:20px;}
.section-title{font-size:11px;font-weight:700;color:#1a1a1a;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #e8ddd4;padding-bottom:6px;margin-bottom:12px;}
.data-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
.data-item label{font-size:9px;color:#888;text-transform:uppercase;letter-spacing:0.5px;display:block;margin-bottom:2px;}
.data-item span{font-size:11px;color:#1a1a1a;font-weight:500;}
.data-item.full{grid-column:1/-1;}
.highlight{background:#fff8f0;border:1px solid #f39c12;border-radius:6px;padding:10px 14px;}
.highlight label{color:#e67e22;}
.highlight span{font-size:13px;font-weight:700;color:#c0392b;}

/* CLAUSULAS */
.clausulas{font-size:10px;color:#333;line-height:1.8;white-space:pre-wrap;}
.clausula-default{font-size:10px;color:#555;line-height:1.8;}
.clausula-default p{margin-bottom:8px;}

/* FIRMA */
.firma-section{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:40px;padding-top:20px;border-top:1px solid #e8ddd4;}
.firma-box{text-align:center;}
.firma-line{border-bottom:1px solid #1a1a1a;margin-bottom:8px;height:40px;}
.firma-label{font-size:9px;color:#888;text-transform:uppercase;letter-spacing:0.5px;}
.firma-name{font-size:10px;color:#1a1a1a;font-weight:600;margin-top:4px;}

/* PIE */
.footer{margin-top:30px;padding-top:12px;border-top:1px solid #e8ddd4;display:flex;justify-content:space-between;align-items:center;}
.footer img{height:14px;opacity:0.35;}
.footer p{font-size:8px;color:#aaa;}

.firma-section{display:grid;grid-template-columns:1fr 1fr;gap:60px;margin-top:10px;padding-top:20px;border-top:1px solid #e8ddd4;}
.firma-box{text-align:center;}
.firma-line{border-bottom:1.5px solid #1a1a1a;margin-bottom:10px;height:50px;}
.firma-label{font-size:9px;color:#c0392b;text-transform:uppercase;letter-spacing:0.8px;font-weight:700;}
.firma-name{font-size:11px;color:#1a1a1a;font-weight:700;margin-top:6px;}
.firma-cargo{font-size:9px;color:#555;margin-top:2px;}
.firma-nif{font-size:9px;color:#888;margin-top:1px;}
.firma-fecha{font-size:9px;color:#888;margin-top:4px;}
.firma-ok{font-size:9px;color:#27ae60;font-weight:700;margin-top:4px;}
@page{margin:0;size:A4;}
@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact;}}
</style>
</head>
<body>
<div class="page">

<!-- CABECERA -->
<div class="header">
  <div class="header-left">
    <img src="<?=$logoSymbio?>" onerror="this.style.display='none'" alt="SYMBIO">
    <div class="company">
      <?=xec($emp['company_name']??'')?><br>
      <?php if($emp['tax_id']??''): ?>CIF: <?=xec($emp['tax_id'])?><br><?php endif; ?>
      <?=xec($emp['address']??'')?><?php if($emp['city']??''): ?>, <?=xec($emp['city'])?><?php endif; ?><br>
      <?=xec($emp['email']??'')?>
    </div>
  </div>
  <div class="header-right">
    <div class="contrato-num"><?=xec($c['numero'])?></div>
    <div class="contrato-fecha">Fecha: <?=fD($c['fecha_contrato'])?></div>
    <?php if($c['firmado']): ?>
      <span class="badge-firmado">✓ FIRMADO — <?=fD($c['fecha_firma'])?></span>
    <?php else: ?>
      <span class="badge-pendiente">⏳ PENDIENTE DE FIRMA</span>
    <?php endif; ?>
  </div>
</div>

<!-- PARTES -->
<div class="partes">
  <div class="parte">
    <div class="parte-title">Proveedor del Servicio</div>
    <div class="parte-name"><?=xec($emp['company_name']??'CookinUp Servicios Gastronómicos')?></div>
    <div class="parte-data">
      <?php if($emp['tax_id']??''): ?>CIF: <?=xec($emp['tax_id'])?><br><?php endif; ?>
      <?=xec($emp['address']??'')?><br>
      <?=xec($emp['city']??'')?><?php if($emp['province']??''): ?>, <?=xec($emp['province'])?><?php endif; ?><br>
      <?=xec($emp['phone']??'')?><br>
      <?=xec($emp['email']??'')?>
    </div>
  </div>
  <div class="parte">
    <div class="parte-title">Cliente</div>
    <div class="parte-name"><?=xec($c['nombre_comercial']??$c['company_name']??'')?></div>
    <div class="parte-data">
      <?php if($c['tax_id']??''): ?>CIF/NIF: <?=xec($c['tax_id'])?><br><?php endif; ?>
      <?=xec($c['address']??'')?><br>
      <?=xec($c['city']??'')?><br>
      <?=xec($c['phone']??'')?><br>
      <?=xec($c['email']??'')?>
    </div>
  </div>
</div>

<!-- OBJETO DEL CONTRATO -->
<div class="section">
  <div class="section-title">Objeto del Contrato</div>
  <p style="font-size:10.5px;color:#333;line-height:1.7;">
    El presente contrato regula la prestación del servicio de software de gestión de cocinas profesionales
    <strong>SYMBIO by Cookin'Up</strong>, plataforma SaaS accesible vía web y dispositivos móviles,
    bajo las condiciones económicas y técnicas descritas a continuación.
  </p>
</div>

<!-- CONDICIONES DEL SERVICIO -->
<div class="section">
  <div class="section-title">Condiciones del Servicio</div>
  <div class="data-grid">
    <div class="data-item highlight">
      <label>Plan contratado</label>
      <span><?=xec($c['plan_nombre']??'-')?></span>
    </div>
    <?php
    $iva=floatval($c['iva_porcentaje']??21);
    $mensualBase=floatval($c['precio_mensual']??0);
    $anualBase=floatval($c['precio_anual']??0);
    $ivaMensual=$mensualBase*$iva/100;
    $ivaAnual=$anualBase*$iva/100;
    $mensualTotal=$mensualBase+$ivaMensual;
    $anualTotal=$anualBase+$ivaAnual;
    ?>
    <div class="data-item highlight">
      <label>Total mensual (IVA incl.)</label>
      <span style="font-size:14px"><?=fE($mensualTotal)?>/mes</span>
    </div>
    <div class="data-item highlight">
      <label>Total anual (IVA incl.)</label>
      <span style="font-size:14px"><?=fE($anualTotal)?>/año</span>
    </div>
    <?php if($c['precio_mensual_base']??null): ?>
    <div class="data-item">
      <label>Precio base por restaurante</label>
      <span><?=fE($c['precio_mensual_base'])?>/restaurante/mes</span>
    </div>
    <?php endif; ?>
    <?php
    $precioBase=$c['precio_mensual_base']??null;
    $precioAppcc=$c['incluye_appcc']?($c['precio_appcc']??25):0;
    $precioConsultoria=$c['incluye_consultoria']?($c['precio_consultoria_mod']??18):0;
    if($precioBase||$precioAppcc||$precioConsultoria):
    ?>
    <div class="data-item full" style="background:#fff8f0;border:1px solid #f39c12;border-radius:6px;padding:8px 12px;margin-top:4px;">
      <label style="color:#e67e22;">Desglose del precio</label>
      <div style="font-size:10px;color:#333;margin-top:4px;line-height:1.8;">
        <?php
        $nRest=$c['max_restaurantes']??0;
        $restLabel=$nRest>0?"$nRest restaurante".($nRest>1?'s':''):'Ilimitados';
        ?>
        <?php if($precioBase): ?><div>Plan base: <strong><?=fE($precioBase)?>/restaurante/mes</strong> × <?=$restLabel?></div><?php endif; ?>
        <?php if($precioAppcc): ?><div>Módulo APPCC: <strong>+<?=fE($precioAppcc)?>/restaurante/mes</strong></div><?php endif; ?>
        <?php if($precioConsultoria): ?><div>Módulo Consultoría: <strong>+<?=fE($precioConsultoria)?>/mes</strong></div><?php endif; ?>
        <div style="border-top:1px solid #f39c12;margin-top:4px;padding-top:4px;">
          <div>Base imponible mensual: <strong><?=fE($mensualBase)?>/mes</strong></div>
          <?php if($iva>0): ?><div>IVA (<?=$iva?>%): <strong>+<?=fE($ivaMensual)?>/mes</strong></div><?php else: ?><div style="color:#27ae60">Operación exenta de IVA (0%)</div><?php endif; ?>
          <div style="font-weight:700;color:#c0392b;margin-top:2px;">Total mensual c/IVA: <?=fE($mensualTotal)?>/mes</div>
        </div>
        <?php if($anualBase>0): ?>
        <div style="border-top:1px solid #f39c12;margin-top:4px;padding-top:4px;">
          <div>Base imponible anual: <strong><?=fE($anualBase)?>/año</strong></div>
          <?php if($iva>0): ?><div>IVA (<?=$iva?>%): <strong>+<?=fE($ivaAnual)?>/año</strong></div><?php endif; ?>
          <div style="font-weight:700;color:#c0392b;margin-top:2px;">Total anual c/IVA: <?=fE($anualTotal)?>/año</div>
        </div>
        <?php endif; ?>
      </div>
    </div>
    <?php endif; ?>
    <div class="data-item">
      <label>Precio anual</label>
      <span><?=fE($c['precio_anual'])?></span>
    </div>
    <div class="data-item">
      <label>Nº de establecimientos</label>
      <span><?=$c['max_restaurantes']??'Ilimitados'?></span>
    </div>
    <div class="data-item">
      <label>Módulo APPCC</label>
      <span><?=$c['incluye_appcc']?'✓ Incluido':'✗ No incluido'?></span>
    </div>
    <div class="data-item">
      <label>Módulo Consultoría</label>
      <span><?=$c['incluye_consultoria']?'✓ Incluido':'✗ No incluido'?></span>
    </div>
    <div class="data-item">
      <label>IVA aplicable</label>
      <span><?php echo $iva>0?$iva.'%':'0% — Exento';?></span>
    </div>
    <div class="data-item">
      <label>Permanencia mínima</label>
      <span><?=$c['permanencia_meses']?> meses</span>
    </div>
    <div class="data-item">
      <label>Forma de pago</label>
      <span><?=xec($c['forma_pago']??'Transferencia bancaria')?></span>
    </div>
    <div class="data-item">
      <label>Fecha de inicio</label>
      <span><?=fD($c['fecha_inicio'])?></span>
    </div>
    <div class="data-item">
      <label>Fecha de fin</label>
      <span><?=fD($c['fecha_fin'])?></span>
    </div>
  </div>
</div>

<!-- CLÁUSULAS -->
<div class="section">
  <div class="section-title">Cláusulas y Condiciones Generales</div>
  <?php if($c['clausulas_adicionales']??''): ?>
    <div class="clausulas"><?=xec($c['clausulas_adicionales'])?></div>
  <?php else: ?>
  <div class="clausula-default">
    <p><strong>1. Acceso al servicio.</strong> El cliente tendrá acceso a la plataforma SYMBIO durante la vigencia del contrato, con las funcionalidades incluidas en el plan contratado.</p>
    <p><strong>2. Pago.</strong> El importe acordado se abonará mensualmente por adelantado mediante <?=xec($c['forma_pago']??'transferencia bancaria')?>. El impago de dos mensualidades consecutivas faculta al proveedor a suspender el acceso.</p>
    <p><strong>3. Permanencia.</strong> El contrato tiene una duración mínima de <?=$c['permanencia_meses']?> meses desde la fecha de inicio. La resolución anticipada por parte del cliente conllevará el abono de las mensualidades pendientes hasta completar el período mínimo.</p>
    <p><strong>4. Datos y privacidad.</strong> El proveedor garantiza la confidencialidad de los datos del cliente conforme al RGPD (UE) 2016/679. Los datos se alojan en servidores dentro de la UE y no se ceden a terceros.</p>
    <p><strong>5. Soporte.</strong> El servicio incluye soporte técnico por correo electrónico en horario laboral. El tiempo de respuesta máximo es de 48 horas hábiles.</p>
    <p><strong>6. Actualizaciones.</strong> El proveedor podrá actualizar la plataforma sin previo aviso, garantizando la continuidad del servicio y la compatibilidad con las funcionalidades contratadas.</p>
    <p><strong>7. Jurisdicción.</strong> Las partes se someten a los juzgados y tribunales de Málaga para la resolución de cualquier controversia derivada del presente contrato.</p>
  </div>
  <?php endif; ?>
</div>

<?php if($c['notas']??''): ?>
<div class="section">
  <div class="section-title">Notas adicionales</div>
  <div class="clausulas"><?=xec($c['notas'])?></div>
</div>
<?php endif; ?>

<!-- LUGAR Y FECHA -->
<?php
$ciudadFirma=$c['lugar_firma']??$emp['city']??'';
$df=$c['fecha_firma']??date('Y-m-d');
$partes=explode('-',$df);
$meses=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
$fechaLarga=intval($partes[2]).' de '.$meses[intval($partes[1])-1].' de '.$partes[0];
?>
<div style="text-align:center;font-size:10px;color:#555;margin:30px 0 24px;font-style:italic;">
  En <?=xec($ciudadFirma?:'-')?>, a <?=$fechaLarga?>
</div>

<!-- FIRMAS -->
<div class="firma-section">
  <div class="firma-box">
    <div class="firma-line"></div>
    <div class="firma-label">Por el proveedor</div>
    <div class="firma-name"><?=xec($emp['company_name']??'CookinUp Servicios Gastronómicos')?></div>
    <?php if($emp['tax_id']??''): ?><div class="firma-cargo">CIF: <?=xec($emp['tax_id'])?></div><?php endif; ?>
    <div class="firma-fecha"><?=$fechaLarga?></div>
  </div>
  <div class="firma-box">
    <div class="firma-line"></div>
    <div class="firma-label">Por el cliente</div>
    <?php if($c['firmado']&&$c['firmado_por']): ?>
      <div class="firma-name"><?=xec($c['firmado_por'])?></div>
      <?php if($c['firmado_cargo']??''): ?><div class="firma-cargo"><?=xec($c['firmado_cargo'])?></div><?php endif; ?>
      <?php if($c['firmado_dni']??''): ?><div class="firma-nif">DNI/NIF: <?=xec($c['firmado_dni'])?></div><?php endif; ?>
      <div class="firma-fecha"><?=$fechaLarga?></div>
      <div class="firma-ok">&#10003; Contrato firmado</div>
    <?php else: ?>
      <div class="firma-name"><?=xec($c['nombre_comercial']??$c['company_name']??'')?></div>
      <?php if($c['tax_id']??''): ?><div class="firma-nif">CIF/NIF: <?=xec($c['tax_id'])?></div><?php endif; ?>
      <div class="firma-fecha"><?=$fechaLarga?></div>
    <?php endif; ?>
  </div>
</div>

<!-- PIE -->
<div class="footer">
  <img src="<?=$logoSymbio?>" onerror="this.style.display='none'" alt="SYMBIO">
  <p>SYMBIO by Cookin'Up &mdash; Contrato <?=xec($c['numero'])?> &mdash; <?=$fechaHoy?></p>
</div>

</div>
<script>window.onload=function(){window.print();}</script>
</body>
</html>
