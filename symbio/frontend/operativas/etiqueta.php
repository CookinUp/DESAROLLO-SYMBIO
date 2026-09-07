<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);
$tareaId=(int)($_GET['tarea_id']??0);if(!$tareaId)Response::error('ID de tarea requerido',400);

// Obtener tarea con toda la info — responsable = chef_turno de la operativa
$tarea=Database::get("
    SELECT ot.*,
           od.fecha as op_fecha, od.restaurant_id, od.client_id as op_client_id,
           od.chef_turno_nombre as chef_turno_nombre,
           r.name as restaurant_name, r.logo_url as restaurant_logo,
           r.address as restaurant_address, r.city as restaurant_city
    FROM operativa_tareas ot
    JOIN operativas_diarias od ON ot.operativa_id=od.id
    LEFT JOIN restaurants r ON od.restaurant_id=r.id
    WHERE ot.id=? AND od.client_id=?
",[$tareaId,$clientId]);
if(!$tarea)Response::notFound('Tarea no encontrada');

// POST: registrar impresión y generar lote si no tiene
if($method==='POST'){
    $body=getBody();
    $cantidad=max(1,(int)($body['cantidad']??1));
    $caducidadManual=!empty($body['caducidadManual'])?$body['caducidadManual']:null;
    
    // Generar lote único si no tiene
    $lote=$tarea['lote'];
    if(!$lote){
        $prefix=strtoupper(substr(md5($tarea['operativa_id'].'-'.$tareaId),0,3));
        $fecha=date('Ymd',strtotime($tarea['op_fecha']??'now'));
        $lote=$prefix.'-'.$fecha.'-'.str_pad($tareaId,4,'0',STR_PAD_LEFT);
    }
    
    if($caducidadManual){
        Database::run('UPDATE operativa_tareas SET lote=?,caducidad_manual=?,etiqueta_impresa=1,etiqueta_cantidad=?,etiqueta_fecha_impresion=NOW() WHERE id=?',[$lote,$caducidadManual,$cantidad,$tareaId]);
    } else {
        Database::run('UPDATE operativa_tareas SET lote=?,etiqueta_impresa=1,etiqueta_cantidad=?,etiqueta_fecha_impresion=NOW() WHERE id=?',[$lote,$cantidad,$tareaId]);
    }
    
    Response::success(['lote'=>$lote,'cantidad'=>$cantidad]);
}

// GET: generar HTML de etiquetas para imprimir
if($method==='GET'){
    $cantidad=max(1,(int)($_GET['cantidad']??1));
    $formato=$_GET['formato']??'etiqueta'; // 'etiqueta' (10x5 individual) | 'a4' (4 por hoja)

    
    // Generar lote si no tiene
    $lote=$tarea['lote'];
    if(!$lote){
        $prefix=strtoupper(substr(md5($tarea['operativa_id'].'-'.$tareaId),0,3));
        $fecha=date('Ymd',strtotime($tarea['op_fecha']??'now'));
        $lote=$prefix.'-'.$fecha.'-'.str_pad($tareaId,4,'0',STR_PAD_LEFT);
        Database::run('UPDATE operativa_tareas SET lote=? WHERE id=?',[$lote,$tareaId]);
    }
    
    // Alérgenos de la receta base si tiene
    $alergenos=[];
    if($tarea['base_recipe_id']){
        $ings=Database::all("SELECT DISTINCT a.name,a.icon_file FROM base_recipe_ingredients bri JOIN products p ON bri.product_id=p.id JOIN product_allergens pa ON pa.product_id=p.id JOIN allergens a ON pa.allergen_id=a.id WHERE bri.base_recipe_id=? AND pa.contains=1",[$tarea['base_recipe_id']]);
        $alergenos=$ings;
    }
    
    // Datos para QR
    $caducidad=$tarea['caducidad_manual']??$tarea['caducidad']??null;
    $chef=trim($tarea['chef_turno_nombre']??'');
    $qrData=json_encode([
        'lote'=>$lote,
        'nombre'=>$tarea['nombre'],
        'elaborado'=>$tarea['op_fecha'],
        'caduca'=>$caducidad,
        'conservacion'=>$tarea['conservacion']??'',
        'chef'=>$chef,
        'restaurante'=>$tarea['restaurant_name']??'',
        'alergenos'=>array_column($alergenos,'name'),
    ],JSON_UNESCAPED_UNICODE);
    
    // Conservación con icono
    $conserv=$tarea['conservacion']??'';
    $conservIcon='🌡️';$conservColor='#666';
    if(stripos($conserv,'congel')!==false){$conservIcon='❄️';$conservColor='#1e40af';}
    elseif(stripos($conserv,'refrig')!==false||stripos($conserv,'frio')!==false||stripos($conserv,'cámara')!==false){$conservIcon='🧊';$conservColor='#0891b2';}
    elseif(stripos($conserv,'seco')!==false||stripos($conserv,'ambiente')!==false){$conservIcon='📦';$conservColor='#92400e';}
    $tempObj=$tarea['temperatura_objetivo']??'';
    
    $logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
    $restaurantLogo=$tarea['restaurant_logo']??'';
    if($restaurantLogo&&!str_starts_with($restaurantLogo,'http'))$restaurantLogo='https://symbio.cookinup.es/uploads/'.$restaurantLogo;
    
    // Alérgenos HTML
    $alergenosHtml='';
    foreach($alergenos as $a){
        $icon=$a['icon_file']?'<img src="https://symbio.cookinup.es/assets/alergenos/'.htmlspecialchars($a['icon_file']).'" style="height:12px;width:12px;object-fit:contain;vertical-align:middle" onerror="this.style.display=\'none\'"> ':'';
        $alergenosHtml.='<span style="display:inline-flex;align-items:center;gap:2px;background:#fef3c7;border:1px solid #f59e0b;border-radius:3px;padding:1px 4px;font-size:7px;color:#92400e;margin:1px">'.$icon.htmlspecialchars($a['name']).'</span>';
    }
    
    // QR
    $qrUrl='https://api.qrserver.com/v1/create-qr-code/?size=80x80&data='.urlencode($qrData);
    
    // Logos HTML
    // Logo restaurante prominente + symbio
    if($restaurantLogo){
        $logosHtml='<img src="'.htmlspecialchars($restaurantLogo).'" style="height:30px;max-width:110px;object-fit:contain" onerror="this.style.display=\'none\'">';
        $logosHtml.=' <img src="'.$logoSymbio.'" style="height:12px;object-fit:contain;opacity:0.5" onerror="this.style.display=\'none\'">';
    } else {
        $logosHtml='<img src="'.$logoSymbio.'" style="height:20px;object-fit:contain" onerror="this.style.display=\'none\'">';
    }
    
    // Generar N etiquetas
    $etiquetasHtml='';
    for($i=0;$i<$cantidad;$i++){
        $etiquetasHtml.='
        <div class="etiqueta">
          <div class="header">
            <div class="logos">'.$logosHtml.'</div>
            <img src="'.$qrUrl.'" style="width:50px;height:50px" alt="QR">
          </div>
          <div class="nombre">'.htmlspecialchars($tarea['nombre']).'</div>
          <div class="divider"></div>
          <div class="grid2">
            <div class="field"><span class="label">Lote</span><span class="value mono">'.$lote.'</span></div>
            <div class="field"><span class="label">Elaborado</span><span class="value">'.($tarea['op_fecha']?date('d/m/Y',strtotime($tarea['op_fecha'])):'—').'</span></div>
            <div class="field"><span class="label">Chef turno</span><span class="value">'.htmlspecialchars($chef?:' — ').'</span></div>
            <div class="field"><span class="label">Caduca</span><span class="value caducidad">'.($caducidad?date('d/m/Y',strtotime($caducidad)):'___/___/______').'</span></div>
          </div>
          <div class="conserv" style="color:'.$conservColor.'">
            '.$conservIcon.' '.htmlspecialchars($conserv?:' — ').($tempObj?' · '.$tempObj:'').'
          </div>
          <div class="restaurante">'.htmlspecialchars($tarea['restaurant_name']??'').'</div>
          '.($alergenosHtml?'<div class="alergenos">'.$alergenosHtml.'</div>':'<div class="sin-alergenos">✓ Sin alérgenos declarados</div>').'
        </div>';
    }
    
    // CSS según formato
    if($formato==='a4'){
        // A4: 10 etiquetas por hoja (2 columnas x 5 filas) - 10x5cm
        $pageStyle='@page{size:A4;margin:5mm;} body{background:#fff;} .page{display:grid;grid-template-columns:1fr 1fr;gap:3mm;} .etiqueta{width:100%;height:47mm;border:1px solid #1a1a1a;border-radius:3px;padding:3px 5px;display:flex;flex-direction:column;gap:1px;page-break-inside:avoid;overflow:hidden;}';
    } else {
        // Impresora de etiquetas: una por página 10x5cm
        $pageStyle='@page{size:100mm 50mm;margin:0;} body{background:#fff;padding:0;} .page{display:block;} .etiqueta{width:100mm;height:50mm;border:none;border-radius:0;padding:5px 6px;display:flex;flex-direction:column;gap:2px;page-break-after:always;overflow:hidden;}';
    }
    
    header('Content-Type: text/html; charset=UTF-8');
    echo '<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Etiquetas — '.htmlspecialchars($tarea['nombre']).'</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,Helvetica,sans-serif;background:#f0f0f0;padding:8px;}
'.$pageStyle.'
.header{display:flex;justify-content:space-between;align-items:flex-start;}
.logos{display:flex;align-items:center;gap:4px;}
.nombre{font-size:10px;font-weight:700;color:#1a1a1a;line-height:1.2;margin-top:2px;}
.divider{height:1px;background:#e5e7eb;margin:2px 0;}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:1px 6px;}
.field{display:flex;flex-direction:column;}
.label{font-size:6px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.3px;}
.value{font-size:8px;font-weight:600;color:#1a1a1a;}
.value.mono{font-family:monospace;font-size:7px;color:#c0392b;}
.value.caducidad{color:#c0392b;}
.conserv{font-size:8px;font-weight:600;margin-top:1px;}
.restaurante{font-size:7px;color:#6b7280;}
.alergenos{display:flex;flex-wrap:wrap;gap:1px;margin-top:1px;}
.sin-alergenos{font-size:7px;color:#16a34a;margin-top:1px;}
@media screen{.etiqueta{border:1.5px solid #1a1a1a;border-radius:6px;margin:4px;width:378px;height:189px;}}
</style></head><body>
<div class="page">'.$etiquetasHtml.'</div>
<script>window.onload=function(){window.print();}</script>
</body></html>';
    exit;
}

Response::error('Método no permitido',405);
