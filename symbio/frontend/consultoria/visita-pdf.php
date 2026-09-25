<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);
try{$adminUser=Database::get("SELECT u.first_name,u.last_name,u.email,u.avatar_url,u.phone,c.company_name as client_company,c.tax_id as client_tax_id,c.address as client_address,c.city as client_city,c.phone as client_phone,c.logo_url as client_logo FROM users u LEFT JOIN clients c ON u.client_id=c.id WHERE u.client_id=? AND u.role='admin' LIMIT 1",[$clientId]);}catch(Exception $e){$adminUser=null;}
$adminCompany=$adminUser?($adminUser['client_company']??''):($user['email']??'');
$adminLogo=$adminUser?($adminUser['client_logo']??''):'';
$adminAvatar=$adminUser?($adminUser['avatar_url']??''):'';
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);

$v=Database::get("SELECT v.*,bc.name as bc_name,bc.address as bc_address,bc.phone as bc_phone,bc.email as bc_email,r.name as r_name,r.address as r_address FROM consultoria_visitas v LEFT JOIN business_clients bc ON v.business_client_id=bc.id LEFT JOIN restaurants r ON v.restaurant_id=r.id WHERE v.id=? AND v.client_id=? AND v.is_active=1",[$id,$clientId]);
if(!$v)Response::notFound('Visita no encontrada');

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$logoCookinup='https://symbio.cookinup.es/logo-cookinup.png';
$fechaVisita=date('d/m/Y',strtotime($v['fecha_visita']));
$duracion='';
if($v['hora_inicio']&&$v['hora_fin']){
    $ini=strtotime($v['hora_inicio']);$fin=strtotime($v['hora_fin']);
    $mins=round(($fin-$ini)/60);
    $duracion=$mins>=60?floor($mins/60).'h '.($mins%60?($mins%60).'min':''):$mins.'min';
}
$estrellas=$v['valoracion']?str_repeat('★',$v['valoracion']).str_repeat('☆',5-$v['valoracion']):'';

function xe($v){return html_entity_decode((string)$v,ENT_QUOTES|ENT_HTML5,'UTF-8');}
function nl($v){return nl2br(htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8'));}

header('Content-Type: text/html; charset=UTF-8');
echo "<!DOCTYPE html><html><head><meta charset='UTF-8'>
<title>Informe Visita ".xe($v['numero'])."</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:13px;color:#1a1a1a;background:#fff;padding:24px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:14px;margin-bottom:20px;}
.logos{display:flex;align-items:center;gap:16px;}
.logos img{height:36px;object-fit:contain;}
.title-block h1{font-size:18px;font-weight:700;color:#1a1a1a;}
.title-block p{font-size:10px;color:#666;margin-top:2px;}
.badge{display:inline-block;background:#c0392b;color:#fff;font-size:9px;font-weight:700;padding:2px 10px;border-radius:20px;margin-top:4px;}
.info-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:18px;}
.info-box{background:#f9f6f3;border-radius:8px;padding:12px;}
.info-box h3{font-size:9px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;}
.info-box p{font-size:10px;color:#333;line-height:1.6;}
.section{margin-bottom:16px;}
.section-title{font-size:10px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.8px;border-bottom:1px solid #eee;padding-bottom:4px;margin-bottom:8px;}
.content{font-size:11px;color:#333;line-height:1.75;background:#fafafa;border-radius:6px;padding:10px 14px;}
.stars{color:#f39c12;font-size:16px;letter-spacing:2px;}
.footer{margin-top:24px;border-top:1px solid #eee;padding-top:8px;display:flex;justify-content:space-between;font-size:9px;color:#aaa;}
</style>
</head><body>
<div class='header'>
  <div class='logos'>
    <img src='$logoSymbio' onerror=\"this.style.display='none'\">
    <img src='$logoCookinup' onerror=\"this.style.display='none'\">
  </div>
  <div class='title-block' style='text-align:right'>
    <h1>INFORME DE VISITA DE SEGUIMIENTO</h1>
    <p>".xe($v['numero'])." &nbsp;·&nbsp; $fechaVisita</p>
    <span class='badge'>".strtoupper(xe($v['tipo_visita']))."</span>
  </div>
</div>

<div class='info-grid'>
  <div class='info-box'>
    <h3>Cliente</h3>
    <p><strong>".xe($v['bc_name']??'—')."</strong></p>
    ".($v['bc_address']?"<p>".xe($v['bc_address'])."</p>":'')."
    ".($v['bc_phone']?"<p>".xe($v['bc_phone'])."</p>":'')."
    ".($v['bc_email']?"<p>".xe($v['bc_email'])."</p>":'')."
  </div>
  <div class='info-box'>
    <h3>Datos de la visita</h3>
    <p><strong>Fecha:</strong> $fechaVisita</p>
    ".($v['hora_inicio']?"<p><strong>Horario:</strong> ".xe($v['hora_inicio'])." - ".xe($v['hora_fin']??'')." $duracion</p>":'')."
    ".($v['restaurant_name']?"<p><strong>Restaurante:</strong> ".xe($v['restaurant_name'])."</p>":'')."
    ".($v['personas_presentes']?"<p><strong>Presentes:</strong> ".xe($v['personas_presentes'])."</p>":'')."
    ".($v['valoracion']?"<p><strong>Valoración:</strong> <span class='stars'>$estrellas</span></p>":'')."
  </div>
</div>

".($v['objetivos']?"<div class='section'><div class='section-title'>Objetivos de la visita</div><div class='content'>".nl($v['objetivos'])."</div></div>":'')."
".($v['observaciones']?"<div class='section'><div class='section-title'>Observaciones</div><div class='content'>".nl($v['observaciones'])."</div></div>":'')."
".($v['conclusiones']?"<div class='section'><div class='section-title'>Conclusiones</div><div class='content'>".nl($v['conclusiones'])."</div></div>":'')."
".($v['proximos_pasos']?"<div class='section'><div class='section-title'>Próximos pasos</div><div class='content'>".nl($v['proximos_pasos'])."</div></div>":'')."

<div class='footer'>
  <span>".xe($v['bc_name']??'')." · Visita ".xe($v['numero'])." · $fechaVisita</span>
  <span>SYMBIO by Cookin'Up · symbio.cookinup.es</span>
</div>
</body></html>";
