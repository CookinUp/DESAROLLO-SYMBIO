<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);$isSA=$user['role']==='superadmin';
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);

$op=$isSA?Database::get("SELECT od.*,r.name as restaurant_name,r.logo_url as restaurant_logo,c.name as carta_name FROM operativas_diarias od LEFT JOIN restaurants r ON od.restaurant_id=r.id LEFT JOIN cartas c ON od.carta_id=c.id WHERE od.id=?",[$id]):Database::get("SELECT od.*,r.name as restaurant_name,r.logo_url as restaurant_logo,c.name as carta_name FROM operativas_diarias od LEFT JOIN restaurants r ON od.restaurant_id=r.id LEFT JOIN cartas c ON od.carta_id=c.id WHERE od.id=? AND od.client_id=?",[$id,$clientId]);
if(!$op)Response::notFound('Operativa no encontrada');

$tareas=Database::all("SELECT ot.*,u.first_name as resp_fn,u.last_name as resp_ln FROM operativa_tareas ot LEFT JOIN users u ON ot.responsable_id=u.id WHERE ot.operativa_id=? ORDER BY ot.tipo,ot.sort_order",[$id]);

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$restaurantLogo=$op['restaurant_logo']??'';
if($restaurantLogo&&!str_starts_with($restaurantLogo,'http'))$restaurantLogo='https://symbio.cookinup.es/uploads/'.$restaurantLogo;

$turnoLabel=['manana'=>'Turno Mañana','tarde'=>'Turno Tarde','dia_completo'=>'Día Completo'][$op['turno']]??$op['turno'];
$estadoLabel=['borrador'=>'Borrador','activa'=>'Activa','cerrada'=>'Cerrada'][$op['estado']]??$op['estado'];
$fechaStr=date('d/m/Y',strtotime($op['fecha']));
$fechaHoy=date('d/m/Y');

function xeop($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}

// Agrupar tareas por tipo
$grupos=['mise_en_place'=>[],'produccion'=>[],'limpieza'=>[],'appcc'=>[]];
foreach($tareas as $t){$grupos[$t['tipo']][]=$t;}

$tipoLabels=['mise_en_place'=>'Mise en Place','produccion'=>'Producción Recetas Base','limpieza'=>'Limpiezas','appcc'=>'Controles APPCC'];
$tipoColors=['mise_en_place'=>'#2980b9','produccion'=>'#27ae60','limpieza'=>'#8e44ad','appcc'=>'#c0392b'];

$totalTareas=count($tareas);
$completadas=count(array_filter($tareas,fn($t)=>$t['estado']==='completado'));
$pendientes=count(array_filter($tareas,fn($t)=>$t['estado']==='pendiente'));
$enProceso=count(array_filter($tareas,fn($t)=>$t['estado']==='en_proceso'));

$gruposHtml='';
foreach($grupos as $tipo=>$items){
    if(empty($items))continue;
    $color=$tipoColors[$tipo];$label=$tipoLabels[$tipo];
    $rows='';
    foreach($items as $t){
        $estado=$t['estado'];
        $estadoIcon=['pendiente'=>'○','en_proceso'=>'◑','completado'=>'●'][$estado]??'○';
        $estadoColor=['pendiente'=>'#e74c3c','en_proceso'=>'#f39c12','completado'=>'#27ae60'][$estado]??'#999';
        $resp=trim(($t['resp_fn']??'').(' '.($t['resp_ln']??'')));
        $extras='';
        if($tipo==='produccion'){
            $tags=[];
            if($t['envasado_vacio'])$tags[]='<span style="background:#2980b9;color:#fff;padding:1px 5px;border-radius:3px;font-size:8px">Vacío</span>';
            if($t['abatido'])$tags[]='<span style="background:#8e44ad;color:#fff;padding:1px 5px;border-radius:3px;font-size:8px">Abatido</span>';
            if($t['congelado'])$tags[]='<span style="background:#16a085;color:#fff;padding:1px 5px;border-radius:3px;font-size:8px">Congelado</span>';
            if($t['caducidad'])$tags[]='<span style="background:#e67e22;color:#fff;padding:1px 5px;border-radius:3px;font-size:8px">Cad: '.date('d/m/Y',strtotime($t['caducidad'])).'</span>';
            if($tags)$extras='<div style="margin-top:3px">'.implode(' ',$tags).'</div>';
        }
        if($tipo==='appcc'&&$t['temperatura_real']){
            $extras.='<div style="font-size:9px;color:#666;margin-top:2px">T° registrada: '.$t['temperatura_real'].'°C</div>';
        }
        if($t['notas']){$extras.='<div style="font-size:9px;color:#888;margin-top:2px;font-style:italic">'.xeop($t['notas']).'</div>';}
        $rows.='<tr style="'.($estado==='completado'?'background:#f0fff4':'').($t['es_critico']?' border-left:3px solid #c0392b':'').'">
            <td style="padding:5px 8px;width:20px;text-align:center;font-size:14px;color:'.$estadoColor.'">'.$estadoIcon.'</td>
            <td style="padding:5px 8px">
                <div style="font-weight:'.($t['es_critico']?'700':'500').'">'.xeop($t['nombre']).'</div>
                '.($t['descripcion']?'<div style="font-size:9px;color:#666;margin-top:1px">'.xeop($t['descripcion']).'</div>':'').'
                '.$extras.'
            </td>
            <td style="padding:5px 8px;text-align:center;font-size:10px">'.($t['cantidad']?number_format((float)$t['cantidad'],3,',','.').' '.xeop($t['unidad']??''):'—').'</td>
            <td style="padding:5px 8px;text-align:center;font-size:9px;color:#666">'.($resp?xeop($resp):'—').'</td>
            <td style="padding:5px 8px;text-align:center;font-size:9px">'.($t['hora_inicio']?substr($t['hora_inicio'],0,5):'__:__').'</td>
            <td style="padding:5px 8px;text-align:center;font-size:9px">'.($t['hora_fin']?substr($t['hora_fin'],0,5):'__:__').'</td>
            <td style="padding:5px 8px;width:60px;text-align:center">
                <div style="width:16px;height:16px;border:2px solid #ccc;border-radius:3px;margin:auto;'.($estado==='completado'?'background:#27ae60;border-color:#27ae60':'').'"></div>
            </td>
        </tr>';
    }
    $gruposHtml.='<div style="margin-bottom:16px">
        <div style="background:'.$color.';color:#fff;padding:6px 12px;border-radius:6px 6px 0 0;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">'.$label.' ('.count($items).')</div>
        <table style="width:100%;border-collapse:collapse;font-size:10px">
            <thead><tr style="background:#f5f5f5">
                <th style="padding:4px 8px;width:20px"></th>
                <th style="padding:4px 8px;text-align:left">Tarea</th>
                <th style="padding:4px 8px;text-align:center;width:80px">Cantidad</th>
                <th style="padding:4px 8px;text-align:center;width:80px">Responsable</th>
                <th style="padding:4px 8px;text-align:center;width:50px">Inicio</th>
                <th style="padding:4px 8px;text-align:center;width:50px">Fin</th>
                <th style="padding:4px 8px;text-align:center;width:40px">✓</th>
            </tr></thead>
            <tbody>'.$rows.'</tbody>
        </table>
    </div>';
}

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Operativa <?=xeop($fechaStr)?> — <?=xeop($op['restaurant_name']??'')?></title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');

*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:15px;}
.header{border-bottom:3px solid #c0392b;padding-bottom:10px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:flex-start;}
.logos{display:flex;align-items:center;gap:10px;}
.logos img{height:30px;object-fit:contain;}
.title h1{font-size:14px;font-weight:700;color:#c0392b;text-transform:uppercase;}
.title p{font-size:10px;color:#666;margin-top:2px;}
.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:14px;}
.kpi{background:#f5f0eb;border-radius:6px;padding:6px;text-align:center;}
.kpi .val{font-size:18px;font-weight:700;}
.kpi .lbl{font-size:8px;color:#666;text-transform:uppercase;}
.footer{margin-top:14px;border-top:1px solid #eee;padding-top:8px;display:flex;justify-content:space-between;font-size:9px;color:#aaa;}
@media print{body{padding:5px;}@page{margin:0.8cm;size:A4 landscape;}}
</style></head><body>
<div class="header">
  <div>
    <div class="logos">
      <img src="<?=$logoSymbio?>" onerror="this.style.display='none'">
      <?php if($restaurantLogo): ?><img src="<?=xeop($restaurantLogo)?>" onerror="this.style.display='none'"><?php endif; ?>
    </div>
    <div class="title" style="margin-top:6px">
      <h1>OPERATIVA DIARIA — <?=xeop($turnoLabel)?></h1>
      <p><?=xeop($op['restaurant_name']??'')?> &nbsp;|&nbsp; <?=$fechaStr?> &nbsp;|&nbsp; Chef: <strong><?=xeop($op['chef_turno_nombre']??'—')?></strong> &nbsp;|&nbsp; Carta: <?=xeop($op['carta_name']??'—')?></p>
    </div>
  </div>
  <div style="text-align:right;font-size:10px">
    <div style="background:<?=$op['estado']==='cerrada'?'#27ae60':($op['estado']==='activa'?'#2980b9':'#999')?>;color:#fff;padding:3px 10px;border-radius:12px;font-weight:700;font-size:10px"><?=xeop($estadoLabel)?></div>
    <div style="margin-top:4px;color:#666">Generado: <?=$fechaHoy?></div>
  </div>
</div>

<div class="kpis">
  <div class="kpi"><div class="val"><?=$totalTareas?></div><div class="lbl">Total tareas</div></div>
  <div class="kpi"><div class="val" style="color:#27ae60"><?=$completadas?></div><div class="lbl">Completadas</div></div>
  <div class="kpi"><div class="val" style="color:#f39c12"><?=$enProceso?></div><div class="lbl">En proceso</div></div>
  <div class="kpi"><div class="val" style="color:#e74c3c"><?=$pendientes?></div><div class="lbl">Pendientes</div></div>
  <div class="kpi"><div class="val" style="color:#2980b9"><?=$totalTareas>0?round($completadas/$totalTareas*100).'%':'0%'?></div><div class="lbl">Progreso</div></div>
</div>

<?=$gruposHtml?>

<?php if($op['notas_cierre']): ?>
<div style="background:#fffbf0;border-left:3px solid #f39c12;padding:8px 12px;border-radius:0 6px 6px 0;margin-top:10px;font-size:10px">
  <strong>Notas de cierre:</strong> <?=xeop($op['notas_cierre'])?>
</div>
<?php endif; ?>

<div class="footer">
  <img src="<?=$logoSymbio?>" style="height:18px;opacity:0.5" onerror="this.style.display='none'">
  <p>SYMBIO by CookinUp &mdash; Operativa <?=$fechaStr?></p>
</div>
<script>window.onload=function(){window.print();}</script>
</body></html>
