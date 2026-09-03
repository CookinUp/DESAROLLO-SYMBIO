<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=urldecode(getParam('token',''));
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??0);
$restaurantId=(int)($_GET['restaurant_id']??0);
$mes=getParam('mes',date('Y-m'));
if(!$restaurantId)Response::error('Restaurante requerido',400);

$rest=Database::get('SELECT * FROM restaurants WHERE id=? AND client_id=? AND is_active=1',[$restaurantId,$clientId]);
if(!$rest)Response::notFound('Restaurante no encontrado');

$cierre=Database::get('SELECT cm.*,r.name as restaurant_name FROM appcc_cierres_mes cm LEFT JOIN restaurants r ON cm.restaurant_id=r.id WHERE cm.restaurant_id=? AND cm.mes_anio=? AND cm.client_id=?',[$restaurantId,$mes,$clientId]);

$equipos=Database::all("SELECT ae.*,(SELECT COUNT(*) FROM appcc_registros ar WHERE ar.equipo_id=ae.id AND ar.mes_anio=?) as total_registros,(SELECT COUNT(*) FROM appcc_registros ar WHERE ar.equipo_id=ae.id AND ar.mes_anio=? AND ar.estado='correcto') as correctos,(SELECT COUNT(*) FROM appcc_registros ar WHERE ar.equipo_id=ae.id AND ar.mes_anio=? AND ar.estado='incidencia') as incidencias FROM appcc_equipos ae WHERE ae.restaurant_id=? AND ae.activo=1 ORDER BY ae.tipo,ae.nombre",[$mes,$mes,$mes,$restaurantId]);

$registros=Database::all("SELECT ar.*,ae.nombre as equipo_nombre,ae.tipo as equipo_tipo FROM appcc_registros ar JOIN appcc_equipos ae ON ar.equipo_id=ae.id WHERE ar.restaurant_id=? AND ar.mes_anio=? AND ar.client_id=? ORDER BY ae.tipo,ae.nombre,ar.fecha,ar.hora",[$restaurantId,$mes,$clientId]);

try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronomicos'];

try{$adminUser=Database::get("SELECT u.avatar_url,c.company_name as client_company,c.logo_url as client_logo FROM users u LEFT JOIN clients c ON u.client_id=c.id WHERE u.client_id=? AND u.role='admin' LIMIT 1",[$clientId]);}catch(Exception $e){$adminUser=null;}
$adminLogo=$adminUser?($adminUser['client_logo']??$adminUser['avatar_url']??''):'';
$adminCompany=$adminUser?($adminUser['client_company']??''):$emp['company_name'];

function xe($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}

// Helper: devuelve la unidad correcta según tipo de equipo
function getUnidad($tipo){
    if(in_array($tipo,['desinfeccion_verduras'])) return 'ppm';
    if(in_array($tipo,['agua_cloro','agua'])) return 'mg/L';
    return '°C';
}

// Helper: devuelve la etiqueta de la columna según tipo de equipo
function getColLabel($tipo){
    if(in_array($tipo,['desinfeccion_verduras','agua_cloro','agua'])) return 'Parámetro';
    return 'Temperatura';
}

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$logoRestaurante=$rest['logo_url']??'';
$logoCliente=$adminLogo??'';
// Logo del business client (cliente de asesoría vinculado al restaurante)
if(!empty($rest['business_client_id'])){
  try{
    $bc=Database::get('SELECT logo_url,name FROM business_clients WHERE id=?',[$rest['business_client_id']]);
    if($bc && !empty($bc['logo_url'])) $logoCliente=$bc['logo_url'];
  }catch(Exception $e){}
}
$mesLabel=date('F Y',strtotime($mes.'-01'));
$fechaHoy=date('d/m/Y');

// Agrupar registros por equipo
$regPorEquipo=[];
foreach($registros as $r){$regPorEquipo[$r['equipo_id']][]=$r;}

// HTML de equipos
$equiposHtml='';
foreach($equipos as $eq){
    $regs=$regPorEquipo[$eq['id']]??[];
    $pct=$eq['total_registros']>0?round($eq['correctos']/$eq['total_registros']*100):0;
    $color=$pct>=90?'#27ae60':($pct>=70?'#f39c12':'#c0392b');
    $colLabel=getColLabel($eq['tipo']);
    $equiposHtml.="<div class='equipo-section'>
        <div class='equipo-header'>
            <span class='equipo-nombre'>".xe($eq['nombre'])."</span>
            <span class='equipo-tipo'>".xe($eq['tipo'])."</span>
            <span class='equipo-stats' style='color:$color'>$pct% cumplimiento ({$eq['correctos']}/{$eq['total_registros']})</span>
        </div>";
    if(!empty($regs)){
        $equiposHtml.="<table><thead><tr><th>Fecha</th><th>Hora</th><th>$colLabel</th><th>Estado</th><th>Firmado por</th><th>Observaciones</th><th>Validado</th></tr></thead><tbody>";
        foreach($regs as $r){
            $estColor=$r['estado']==='correcto'?'#27ae60':($r['estado']==='incidencia'?'#c0392b':'#888');
            $unidad=getUnidad($r['equipo_tipo']??'');
            $tipo_eq=$r['equipo_tipo']??'';
            $valorMostrado='—';
            // Para agua_cloro y agua: el valor real está en valor_numerico (mg/L)
            if(in_array($tipo_eq,['agua_cloro','agua']) && $r['valor_numerico']!==null){
                $valorMostrado=$r['valor_numerico'].' mg/L';
            }elseif($r['temperatura']!==null){
                $valorMostrado=$r['temperatura'].' '.$unidad;
            }elseif($r['valor_numerico']!==null){
                $valorMostrado=$r['valor_numerico'];
            }
            $equiposHtml.="<tr class='".($r['estado']==='incidencia'?'incidencia':'')."'>
                <td>".date('d/m/Y',strtotime($r['fecha']))."</td>
                <td>".($r['hora']?substr($r['hora'],0,5):'-')."</td>
                <td>".$valorMostrado."</td>
                <td><span style='color:$estColor;font-weight:700'>".xe($r['estado'])."</span></td>
                <td>".xe($r['firmado_por_nombre'])."</td>
                <td>".xe(substr($r['observaciones']??'',0,50))."</td>
                <td>".($r['validado']?'<span style=\"color:#27ae60\">✓</span>':'<span style=\"color:#888\">—</span>')."</td>
            </tr>";
            if($r['estado']==='incidencia'&&$r['accion_correctora']){
                $equiposHtml.="<tr class='accion'><td colspan='7'><strong>Acción correctora:</strong> ".xe($r['accion_correctora'])."</td></tr>";
            }
        }
        $equiposHtml.="</tbody></table>";
    }else{
        $equiposHtml.="<p class='sin-registros'>Sin registros este mes</p>";
    }
    $equiposHtml.="</div>";
}

$totalReg=count($registros);
$totalCorrectos=count(array_filter($registros,fn($r)=>$r['estado']==='correcto'));
$totalIncidencias=count(array_filter($registros,fn($r)=>$r['estado']==='incidencia'));
$pctGlobal=$totalReg>0?round($totalCorrectos/$totalReg*100):0;

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Registros APPCC - <?=xe($rest['name'])?> - <?=$mesLabel?></title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,Helvetica,sans-serif;font-size:9px;color:#1a1a1a;background:#fff;padding:16px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:10px;margin-bottom:14px;}
.header-left img{height:32px;object-fit:contain;}
.header-right{text-align:right;}
.header-right h1{font-size:14px;font-weight:700;color:#c0392b;}
.header-right h2{font-size:11px;font-weight:700;}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;}
.kpi{background:#f9f6f3;border-radius:6px;padding:8px;text-align:center;}
.kpi .val{font-size:18px;font-weight:700;}
.kpi .lbl{font-size:8px;color:#888;text-transform:uppercase;}
.equipo-section{margin-bottom:14px;border:1px solid #e0e0e0;border-radius:6px;overflow:hidden;}
.equipo-header{background:#1a1a1a;color:#fff;display:flex;align-items:center;gap:8px;padding:5px 8px;font-size:9px;}
.equipo-nombre{font-weight:700;flex:1;}
.equipo-tipo{background:#c0392b;padding:1px 6px;border-radius:3px;font-size:8px;}
.equipo-stats{font-size:9px;font-weight:700;}
table{width:100%;border-collapse:collapse;font-size:8px;}
th{background:#333;color:#fff;padding:3px 5px;text-align:left;}
td{padding:3px 5px;border-bottom:1px solid #f0f0f0;}
tr.incidencia td{background:#fff5f5;}
tr.accion td{background:#fff8e1;font-size:8px;color:#856404;}
.sin-registros{padding:8px;color:#888;font-style:italic;font-size:8px;}
.footer{margin-top:12px;border-top:1px solid #eee;padding-top:6px;display:flex;justify-content:space-between;font-size:7px;color:#aaa;}
.footer img{height:14px;opacity:0.5;}
.cierre-info{background:#f0f7ff;border-radius:6px;padding:8px;margin-bottom:12px;font-size:8px;}
</style>
</head>
<body>
<div class="header">
  <div class="header-left" style="display:flex;align-items:center;gap:10px;">
    <?php if($logoRestaurante):?><img src="<?=xe($logoRestaurante)?>" style="height:40px;object-fit:contain;" onerror="this.style.display='none'"><?php endif;?>
    <?php if($logoCliente):?><img src="<?=xe($logoCliente)?>" style="height:36px;object-fit:contain;" onerror="this.style.display='none'"><?php endif;?>
    <?php if(!$logoRestaurante&&!$logoCliente):?><img src="<?=$logoSymbio?>" style="height:32px;object-fit:contain;" onerror="this.style.display='none'"><?php endif;?>
  </div>
  <div class="header-right">
    <h1>REGISTROS DE CONTROL APPCC</h1>
    <h2><?=xe($rest['name'])?> &nbsp;|&nbsp; <?=$mesLabel?></h2>
    <p style="font-size:8px;color:#666;"><?=xe($adminCompany)?> | Generado: <?=$fechaHoy?></p>
  </div>
</div>

<div class="kpis">
  <div class="kpi"><div class="val"><?=$totalReg?></div><div class="lbl">Total registros</div></div>
  <div class="kpi"><div class="val" style="color:#27ae60"><?=$totalCorrectos?></div><div class="lbl">Correctos</div></div>
  <div class="kpi"><div class="val" style="color:#c0392b"><?=$totalIncidencias?></div><div class="lbl">Incidencias</div></div>
  <div class="kpi"><div class="val" style="color:<?=$pctGlobal>=90?'#27ae60':($pctGlobal>=70?'#f39c12':'#c0392b')?>"><?=$pctGlobal?>%</div><div class="lbl">Cumplimiento</div></div>
</div>

<?php if($cierre):?>
<div class="cierre-info">
  <strong>Mes cerrado</strong> por <?=xe($cierre['cerrado_por_nombre'])?> el <?=date('d/m/Y H:i',strtotime($cierre['cerrado_at']))?>
  <?php if($cierre['notas']):?> &nbsp;|&nbsp; <?=xe($cierre['notas'])?><?php endif;?>
</div>
<?php endif;?>

<?=$equiposHtml?>

<div class="footer">
  <span>SYMBIO by CookinUp &nbsp;|&nbsp; Registros APPCC: <?=xe($rest['name'])?> &nbsp;|&nbsp; <?=$mesLabel?></span>
  <img src="<?=$logoSymbio?>" onerror="this.style.display='none'">
</div>
</body>
</html>
