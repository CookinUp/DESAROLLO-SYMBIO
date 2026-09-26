<?php
require_once __DIR__.'/config/bootstrap.php';
$fechaHoy=date('d/m/Y');

// Leer datos de la empresa desde superadmin_empresa
try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??[
    'company_name'=>'CookinUp Servicios Gastronomicos',
    'nombre_comercial'=>'CookinUp',
    'tax_id'=>'',
    'address'=>'',
    'city'=>'',
    'province'=>'',
    'postal_code'=>'',
    'email'=>'admin@cookinup.es',
    'website'=>'https://symbio.cookinup.es',
    'phone'=>''
];

function xe($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}

$nombreComercial=xe($emp['nombre_comercial']??$emp['company_name']??'CookinUp');
$razonSocial=xe($emp['company_name']??'CookinUp Servicios Gastronomicos');
$nif=xe($emp['tax_id']??'');
$direccion=xe(trim(($emp['address']??'').($emp['city']?' - '.($emp['city']??''):'').($emp['postal_code']?' ('.$emp['postal_code'].')':'')));
$email=xe($emp['email']??'admin@cookinup.es');
$web=xe($emp['website']??'https://symbio.cookinup.es');
$telefono=xe($emp['phone']??'');

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Política de Privacidad &mdash; SYMBIO by CookinUp</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:14px;color:#1a1a1a;background:#f5f0eb;min-height:100vh;}
.container{max-width:800px;margin:0 auto;padding:40px 20px;}
.header{background:#1a1a1a;padding:20px 40px;display:flex;align-items:center;gap:16px;}
.header img{height:32px;filter:brightness(0) invert(1);}
.header span{color:#fff;font-size:14px;font-weight:600;}
.card{background:#fff;border-radius:12px;padding:40px;margin-top:24px;box-shadow:0 4px 20px rgba(0,0,0,0.06);}
h1{font-size:24px;font-weight:700;color:#c0392b;margin-bottom:8px;}
.subtitle{font-size:12px;color:#888;margin-bottom:32px;}
h2{font-size:16px;font-weight:700;color:#1a1a1a;margin:28px 0 12px;padding-bottom:6px;border-bottom:2px solid #f5f0eb;}
h2:first-of-type{margin-top:0;}
p{line-height:1.8;color:#333;margin-bottom:12px;}
ul{padding-left:20px;margin-bottom:12px;}
li{line-height:1.8;color:#333;margin-bottom:4px;}
.info-box{background:#f9f6f3;border-radius:8px;padding:16px;margin:16px 0;}
.info-box p{margin:0;font-size:13px;}
.info-box strong{color:#1a1a1a;}
a{color:#c0392b;text-decoration:none;}
a:hover{text-decoration:underline;}
.footer{text-align:center;padding:24px;font-size:11px;color:#aaa;}
.back-btn{display:inline-flex;align-items:center;gap:8px;background:#c0392b;color:#fff;padding:10px 20px;border-radius:8px;font-size:13px;font-weight:600;text-decoration:none;margin-bottom:24px;}
.back-btn:hover{background:#a93226;text-decoration:none;}
</style>
</head>
<body>

<div class="header">
  <img src="/logo-symbio.png" onerror="this.style.display='none'" alt="SYMBIO">
  <span>SYMBIO by CookinUp &mdash; Pol&iacute;tica de Privacidad</span>
</div>

<div class="container">
  <a href="javascript:history.back()" class="back-btn">&#8592; Volver</a>

  <div class="card">
    <h1>Pol&iacute;tica de Privacidad</h1>
    <p class="subtitle">Última actualización: <?=$fechaHoy?></p>

    <h2>1. Responsable del Tratamiento</h2>
    <div class="info-box">
      <p><strong>Nombre comercial:</strong> <?=$nombreComercial?></p>
      <p><strong>Razón social:</strong> <?=$razonSocial?></p>
      <?php if($nif): ?><p><strong>NIF/CIF:</strong> <?=$nif?></p><?php endif; ?>
      <?php if($direccion): ?><p><strong>Dirección:</strong> <?=$direccion?></p><?php endif; ?>
      <?php if($telefono): ?><p><strong>Teléfono:</strong> <?=$telefono?></p><?php endif; ?>
      <p><strong>Email de contacto:</strong> <a href="mailto:<?=$email?>"><?=$email?></a></p>
      <p><strong>Web:</strong> <a href="<?=$web?>" target="_blank"><?=$web?></a></p>
    </div>

    <h2>2. Datos que Recopilamos</h2>
    <p>En SYMBIO recopilamos los siguientes datos personales:</p>
    <ul>
      <li><strong>Datos de registro:</strong> nombre, apellidos, dirección de email y contraseña cifrada.</li>
      <li><strong>Datos de empresa:</strong> nombre comercial, razón social, NIF/CIF, dirección, teléfono y web.</li>
      <li><strong>Datos de uso:</strong> registros de actividad dentro de la aplicación (fichas técnicas, cartas, registros APPCC, etc.).</li>
      <li><strong>Datos técnicos:</strong> dirección IP, tipo de dispositivo y navegador para seguridad y control de acceso.</li>
    </ul>

    <h2>3. Finalidad del Tratamiento</h2>
    <p>Tratamos sus datos para las siguientes finalidades:</p>
    <ul>
      <li>Prestación del servicio SYMBIO (gestión de fichas técnicas, cartas, APPCC, consultoría).</li>
      <li>Gestión de su cuenta de usuario y licencia de uso.</li>
      <li>Comunicaciones relacionadas con el servicio (actualizaciones, avisos de licencia).</li>
      <li>Facturación y gestión comercial.</li>
      <li>Cumplimiento de obligaciones legales.</li>
    </ul>

    <h2>4. Base Legal del Tratamiento</h2>
    <ul>
      <li><strong>Ejecución de contrato:</strong> para la prestación del servicio contratado.</li>
      <li><strong>Interés legítimo:</strong> para la seguridad y mejora del servicio.</li>
      <li><strong>Obligación legal:</strong> para el cumplimiento de normativas fiscales y contables.</li>
    </ul>

    <h2>5. Conservación de los Datos</h2>
    <p>Sus datos se conservarán mientras mantenga una cuenta activa en SYMBIO. Una vez cancelada la cuenta, los datos se eliminarán en un plazo máximo de <strong>30 días</strong>, salvo que exista obligación legal de conservarlos (datos fiscales: 5 años; registros APPCC: según normativa aplicable).</p>

    <h2>6. Destinatarios de los Datos</h2>
    <p>Sus datos no se ceden a terceros, salvo:</p>
    <ul>
      <li>Proveedores de servicios tecnológicos necesarios para el funcionamiento de SYMBIO (hosting, email), que actúan como encargados del tratamiento bajo contrato.</li>
      <li>Obligaciones legales ante autoridades competentes.</li>
    </ul>

    <h2>7. Cookies</h2>
    <p>SYMBIO utiliza únicamente <strong>cookies técnicas esenciales</strong> para el funcionamiento de la aplicación:</p>
    <ul>
      <li><strong>Token de autenticación:</strong> almacenado en localStorage para mantener la sesión iniciada.</li>
      <li><strong>Service Worker:</strong> para el funcionamiento como aplicación web progresiva (PWA).</li>
    </ul>
    <p>No utilizamos cookies de seguimiento, analítica ni publicidad. Las cookies técnicas no requieren consentimiento según el artículo 22.2 de la LSSI.</p>

    <h2>8. Sus Derechos (RGPD)</h2>
    <p>Puede ejercer los siguientes derechos enviando un email a <a href="mailto:<?=$email?>"><?=$email?></a>:</p>
    <ul>
      <li><strong>Acceso:</strong> conocer qué datos tratamos sobre usted.</li>
      <li><strong>Rectificación:</strong> corregir datos inexactos.</li>
      <li><strong>Supresión:</strong> solicitar la eliminación de sus datos.</li>
      <li><strong>Oposición:</strong> oponerse al tratamiento en determinadas circunstancias.</li>
      <li><strong>Portabilidad:</strong> recibir sus datos en formato estructurado.</li>
      <li><strong>Limitación:</strong> solicitar la limitación del tratamiento.</li>
    </ul>
    <p>También tiene derecho a presentar una reclamación ante la <strong>Agencia Española de Protección de Datos (AEPD)</strong> en <a href="https://www.aepd.es" target="_blank">www.aepd.es</a>.</p>

    <h2>9. Seguridad</h2>
    <p>Aplicamos medidas técnicas y organizativas para proteger sus datos: cifrado de contraseñas (bcrypt), tokens JWT con expiración, control de dispositivos autorizados y comunicaciones HTTPS.</p>

    <h2>10. Cambios en esta Política</h2>
    <p>Nos reservamos el derecho a actualizar esta política de privacidad. Le notificaremos cualquier cambio significativo a través de la aplicación o por email.</p>

    <div class="info-box" style="margin-top:24px;">
      <p style="font-size:12px;color:#888;">Para cualquier consulta sobre privacidad, contacte con nosotros en <a href="mailto:<?=$email?>"><?=$email?></a></p>
    </div>
  </div>

  <div class="footer">
    SYMBIO by <?=$nombreComercial?> &nbsp;&middot;&nbsp; Pol&iacute;tica de Privacidad &nbsp;&middot;&nbsp; <?=$fechaHoy?>
  </div>
</div>

</body>
</html>