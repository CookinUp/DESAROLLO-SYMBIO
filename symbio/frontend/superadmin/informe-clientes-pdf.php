<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){
    $payload=JWT::decode($tokenFromGet,JWT_SECRET);
    if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');
    $user=$payload;
}else{
    $user=Auth::authenticate();
}
if($user['role']!=='superadmin')Response::forbidden('Solo superadmin');

$search=getParam('search','');
$status=getParam('status','');
$plan=getParam('plan','');
$where='WHERE 1=1';
$params=[];
if($status){$where.=' AND l.status=?';$params[]=$status;}
if($plan){$where.=' AND p.code=?';$params[]=$plan;}
if($search){$where.=' AND (c.company_name LIKE ? OR c.email LIKE ?)';$params[]="%$search%";$params[]="%$search%";}

$licenses=Database::all("SELECT l.id,l.status,l.billing_cycle,l.demo_ends_at,l.current_period_end,l.created_at,l.mod_consultoria,
    c.company_name,c.email,
    p.name as plan_name,
    COALESCE(l.price_monthly,p.price_monthly) as price_monthly,
    COALESCE(l.price_yearly,p.price_yearly) as price_yearly,
    COALESCE(l.mod_appcc_registros,0) as mod_appcc_registros,COALESCE(l.precio_appcc_registros,25) as precio_appcc_registros,
    (SELECT COUNT(*) FROM restaurants r WHERE r.client_id=l.client_id) as restaurant_count,
    (SELECT COUNT(*) FROM users u WHERE u.client_id=l.client_id AND u.is_active=1) as user_count
    FROM licenses l
    JOIN clients c ON l.client_id=c.id
    JOIN plans p ON l.plan_id=p.id
    $where ORDER BY l.status,c.company_name",$params);

try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronomicos'];

$STATUS_LABELS=['active'=>'Activa','demo'=>'Demo','grace_period'=>'Gracia','suspended'=>'Suspendida','pending_verification'=>'Pendiente','cancelled'=>'Cancelada','expired'=>'Expirada'];
$STATUS_COLORS=['active'=>'#27ae60','demo'=>'#f39c12','grace_period'=>'#e67e22','suspended'=>'#c0392b','pending_verification'=>'#2980b9','cancelled'=>'#888','expired'=>'#888'];

$totalActivas=count(array_filter($licenses,fn($l)=>$l['status']==='active'));
$totalDemo=count(array_filter($licenses,fn($l)=>$l['status']==='demo'));
$ingresosMes=array_sum(array_map(fn($l)=>$l['status']==='active'&&(float)$l['price_monthly']>0?(float)$l['price_monthly']:0,$licenses));
$clientesCoste0=count(array_filter($licenses,fn($l)=>$l['status']==='active'&&(float)$l['price_monthly']===0.0));

function xe($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function f2($v){return number_format((float)$v,2,',','.');}

$rows='';
foreach($licenses as $i=>$l){
    $statusLabel=$STATUS_LABELS[$l['status']]??$l['status'];
    $statusColor=$STATUS_COLORS[$l['status']]??'#888';
    $inicio=$l['created_at']?date('d/m/Y',strtotime($l['created_at'])):'-';
    $vence=$l['status']==='demo'?($l['demo_ends_at']??null):($l['current_period_end']??null);
    $venceStr=$vence?date('d/m/Y',strtotime($vence)):'Perpetua';
    $esCoste0=(float)$l['price_monthly']===0.0;
    $rowBg=$i%2===0?'background:#fafafa':'';
    if($esCoste0&&$l['status']==='active')$rowBg='background:#f0f7ff';
    if($esCoste0){
        $precioStr='Coste 0';
    }elseif($l['billing_cycle']==='yearly'&&(float)($l['price_yearly']??0)>0){
        $precioStr=f2($l['price_yearly']).' EUR/ano';
    }elseif((float)$l['price_monthly']>0){
        $precioStr=f2($l['price_monthly']).' EUR/mes';
    }else{
        $precioStr='Coste 0';
    }
    $cons=$l['mod_consultoria']?'Si':'-';
    $appcc=$l['mod_appcc_registros']?'Si ('.(float)($l['precio_appcc_registros']??25).'EUR)':'-';
    $coste0badge=$esCoste0&&$l['status']==='active'?" <span style='font-size:8px;background:#dbeafe;color:#1e40af;padding:1px 4px;border-radius:4px'>coste 0</span>":'';
    $rows.="<tr style='$rowBg'>
        <td>".xe($l['company_name'])."$coste0badge</td>
        <td style='font-size:9px;color:#666'>".xe($l['email'])."</td>
        <td>".xe($l['plan_name'])."</td>
        <td><span style='background:$statusColor;color:#fff;padding:1px 6px;border-radius:10px;font-size:9px;font-weight:700'>$statusLabel</span></td>
        <td style='text-align:center'>".(int)$l['restaurant_count']."</td>
        <td style='text-align:center'>".(int)$l['user_count']."</td>
        <td style='font-size:9px'>$inicio</td>
        <td style='font-size:9px'>$venceStr</td>
        <td style='text-align:right;font-weight:600;color:".($esCoste0?'#888':'#1a1a1a')."'>$precioStr</td>
        <td style='text-align:center'>$cons</td><td style='text-align:center'>$appcc</td>
    </tr>";
}

$fechaHoy=date('d/m/Y');
$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Informe Clientes SYMBIO</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,Helvetica,sans-serif;font-size:10px;color:#1a1a1a;background:#fff;padding:20px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:12px;margin-bottom:16px;}
.header img{height:32px;object-fit:contain;}
.header h1{font-size:16px;font-weight:700;}
.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:16px;}
.kpi{background:#f9f6f3;border-radius:6px;padding:8px;text-align:center;}
.kpi .val{font-size:16px;font-weight:700;}
.kpi .lbl{font-size:9px;color:#888;text-transform:uppercase;}
table{width:100%;border-collapse:collapse;font-size:9px;}
th{background:#1a1a1a;color:#fff;padding:5px 6px;text-align:left;font-size:8px;text-transform:uppercase;}
td{padding:4px 6px;border-bottom:1px solid #f0f0f0;}
.footer{margin-top:16px;border-top:1px solid #eee;padding-top:6px;display:flex;justify-content:space-between;font-size:8px;color:#aaa;}
</style>
</head>
<body>
<div class="header">
  <div>
    <img src="<?=$logoSymbio?>" onerror="this.style.display='none'">
    <p style="margin-top:4px;font-size:9px;color:#888"><?=xe($emp['company_name'])?></p>
  </div>
  <div style="text-align:right">
    <h1>INFORME DE CLIENTES</h1>
    <p>Generado: <?=$fechaHoy?> - Total: <?=count($licenses)?> clientes</p>
  </div>
</div>

<div class="kpis">
  <div class="kpi"><div class="val"><?=count($licenses)?></div><div class="lbl">Total</div></div>
  <div class="kpi"><div class="val" style="color:#27ae60"><?=$totalActivas?></div><div class="lbl">Activos</div></div>
  <div class="kpi"><div class="val" style="color:#f39c12"><?=$totalDemo?></div><div class="lbl">Demo</div></div>
  <div class="kpi"><div class="val" style="color:#2980b9"><?=f2($ingresosMes)?> EUR</div><div class="lbl">Ingresos/mes</div></div>
  <div class="kpi"><div class="val" style="color:#888"><?=$clientesCoste0?></div><div class="lbl">Coste 0</div></div>
</div>

<table>
  <thead><tr>
    <th>Empresa</th><th>Email</th><th>Plan</th><th>Estado</th>
    <th style="text-align:center">Rest.</th><th style="text-align:center">Users</th>
    <th>Inicio</th><th>Vence</th><th style="text-align:right">Precio</th><th style="text-align:center">Cons.</th>
  </tr></thead>
  <tbody><?=$rows?></tbody>
</table>

<div class="footer">
  <span>SYMBIO by CookinUp - Informe interno - <?=$fechaHoy?></span>
  <span>symbio.cookinup.es - admin@cookinup.es</span>
</div>
</body>
</html>
