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

    // SNAPSHOT: guardar datos en etiquetas_generadas para que el QR funcione siempre
    $caducidadFinal=$caducidadManual??$tarea['caducidad']??null;
    $alergenosSnap=[];
    if($tarea['base_recipe_id']){
        $alergenosSnap=Database::all("SELECT DISTINCT a.name,a.icon_file FROM base_recipe_ingredients bri JOIN products p ON bri.product_id=p.id JOIN product_allergens pa ON pa.product_id=p.id JOIN allergens a ON pa.allergen_id=a.id WHERE bri.base_recipe_id=? AND pa.contains=1",[$tarea['base_recipe_id']]);
    }
    if(empty($alergenosSnap)&&!empty($tarea['nombre'])){
        $prod=Database::get("SELECT id FROM products WHERE (name=? OR name LIKE ?) AND is_active=1 LIMIT 1",[$tarea['nombre'],'%'.substr($tarea['nombre'],0,15).'%']);
        if($prod) $alergenosSnap=Database::all("SELECT DISTINCT a.name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=? AND pa.contains=1",[$prod['id']]);
        if(empty($alergenosSnap)){
            $recipe=Database::get("SELECT id FROM base_recipes WHERE name=? AND client_id=? AND is_active=1 LIMIT 1",[$tarea['nombre'],$clientId]);
            if($recipe) $alergenosSnap=Database::all("SELECT DISTINCT a.name,a.icon_file FROM base_recipe_ingredients bri JOIN products p ON bri.product_id=p.id JOIN product_allergens pa ON pa.product_id=p.id JOIN allergens a ON pa.allergen_id=a.id WHERE bri.base_recipe_id=? AND pa.contains=1",[$recipe['id']]);
        }
    }
    $restaurantLogo=$tarea['restaurant_logo']??'';
    if($restaurantLogo&&!str_starts_with($restaurantLogo,'http'))$restaurantLogo='https://symbio.cookinup.es/uploads/'.$restaurantLogo;
    try {
        Database::run("INSERT INTO etiquetas_generadas (lote,client_id,restaurant_id,tarea_id,nombre,elaborado,caduca,conservacion,zona_conservacion,temperatura_objetivo,chef_turno,restaurant_name,restaurant_logo,alergenos_json,cantidad) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE caduca=VALUES(caduca),cantidad=VALUES(cantidad),alergenos_json=VALUES(alergenos_json),zona_conservacion=VALUES(zona_conservacion)",
            [$lote,$clientId,$tarea['restaurant_id']??null,$tareaId,$tarea['nombre'],$tarea['op_fecha']??null,$caducidadFinal,$tarea['conservacion']??null,$tarea['ubicacion']??null,$tarea['temperatura_objetivo']??null,trim($tarea['chef_turno_nombre']??''),$tarea['restaurant_name']??null,$restaurantLogo,json_encode($alergenosSnap,JSON_UNESCAPED_UNICODE),$cantidad]);
    } catch(Exception $e){ /* tabla puede no existir aun */ }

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
    
    // Alérgenos: buscar por receta base si tiene, si no buscar por nombre del producto
    $alergenos=[];
    if($tarea['base_recipe_id']){
        // Alérgenos de los ingredientes de la receta base
        $ings=Database::all("SELECT DISTINCT a.name,a.icon_file FROM base_recipe_ingredients bri JOIN products p ON bri.product_id=p.id JOIN product_allergens pa ON pa.product_id=p.id JOIN allergens a ON pa.allergen_id=a.id WHERE bri.base_recipe_id=? AND pa.contains=1",[$tarea['base_recipe_id']]);
        $alergenos=$ings;
    }
    // Si no hay alérgenos (mise en place sin receta), buscar por nombre del producto/elaboración
    if(empty($alergenos) && !empty($tarea['nombre'])){
        // Buscar producto por nombre exacto o similar
        $prod=Database::get("SELECT id FROM products WHERE (name=? OR name LIKE ?) AND is_active=1 LIMIT 1",
            [$tarea['nombre'],'%'.substr($tarea['nombre'],0,15).'%']);
        if($prod){
            $ings2=Database::all("SELECT DISTINCT a.name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=? AND pa.contains=1",[$prod['id']]);
            if(!empty($ings2)) $alergenos=$ings2;
        }
        // Si aún no hay, buscar en recetas base por nombre
        if(empty($alergenos)){
            $clientId=(int)($user['clientId']??0);
            $recipe=Database::get("SELECT id FROM base_recipes WHERE name=? AND client_id=? AND is_active=1 LIMIT 1",
                [$tarea['nombre'],$clientId]);
            if($recipe){
                $ings3=Database::all("SELECT DISTINCT a.name,a.icon_file FROM base_recipe_ingredients bri JOIN products p ON bri.product_id=p.id JOIN product_allergens pa ON pa.product_id=p.id JOIN allergens a ON pa.allergen_id=a.id WHERE bri.base_recipe_id=? AND pa.contains=1",[$recipe['id']]);
                if(!empty($ings3)) $alergenos=$ings3;
            }
        }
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
    // QR apunta a página pública de trazabilidad
    $qrPublicUrl='https://symbio.cookinup.es/api/etiqueta-publica?lote='.urlencode($lote);
    $qrUrl='https://api.qrserver.com/v1/create-qr-code/?size=200x200&data='.urlencode($qrPublicUrl);
    
    // Logos HTML
    // Logo restaurante prominente + symbio
    if($restaurantLogo){
        $logosHtml='<img src="'.htmlspecialchars($restaurantLogo).'" style="height:30px;max-width:110px;object-fit:contain" onerror="this.style.display=\'none\'">';
        $logosHtml.=' <img src="'.$logoSymbio.'" style="height:12px;object-fit:contain;opacity:0.5" onerror="this.style.display=\'none\'">';
    } else {
        $logosHtml='<img src="'.$logoSymbio.'" style="height:20px;object-fit:contain" onerror="this.style.display=\'none\'">';
    }
    
    // Generar N etiquetas (acumular en array para paginar en A4)
    $etiquetasHtml='';
    $etiquetaItems=[];
    for($i=0;$i<$cantidad;$i++){
        $etiquetaItem='
        <div class="etiqueta">
          <div class="etiqueta-inner">
            <div class="etiqueta-left">
              <div class="logos-small">'.$logosHtml.'</div>
              <div class="nombre">'.htmlspecialchars($tarea['nombre']).'</div>
              <div class="divider"></div>
              <div class="grid2">
                <div class="field"><span class="label">Lote</span><span class="value mono">'.$lote.'</span></div>
                <div class="field"><span class="label">Elaborado</span><span class="value">'.($tarea['op_fecha']?date('d/m/Y',strtotime($tarea['op_fecha'])):'—').'</span></div>
                <div class="field"><span class="label">Chef turno</span><span class="value">'.htmlspecialchars($chef?:' — ').'</span></div>
                <div class="field"><span class="label">Caduca</span><span class="value caducidad">'.($caducidad?date('d/m/Y',strtotime($caducidad)):'___/___/______').'</span></div>
              </div>
              <div class="conserv" style="color:'.$conservColor.'">
                '.$conservIcon.' '.htmlspecialchars($conserv?:' — ').($tempObj?' · '.$tempObj:'').(($tarea['ubicacion']??'')?(' · '.ucfirst(str_replace('_',' ',$tarea['ubicacion']??''))):'').'
              </div>
              <div class="restaurante">'.htmlspecialchars($tarea['restaurant_name']?:'').'</div>
              '.($alergenosHtml?'<div class="alergenos">'.$alergenosHtml.'</div>':'<div class="sin-alergenos">✓ Sin alérgenos</div>').'
            </div>
            <div class="etiqueta-qr">
              <img src="'.$qrUrl.'" style="width:82px;height:82px;display:block" alt="QR">
              <div style="font-size:5.5px;text-align:center;color:#9ca3af;margin-top:2px;line-height:1.3">Escanea<br>para info</div>
            </div>
          </div>
        </div>';
        $etiquetaItems[]=$etiquetaItem;
        $etiquetasHtml.=$etiquetaItem;
    }
    // Paginar para A4: grupos de 10 etiquetas por página
    if($formato==='a4'){
        $chunks=array_chunk($etiquetaItems,10);
        $pagesHtml='';
        foreach($chunks as $chunk){
            $pagesHtml.='<div class="page">'.implode('',$chunk).'</div>';
        }
    }else{
        $pagesHtml='<div class="page">'.$etiquetasHtml.'</div>';
    }
    
        // CSS según formato
    if($formato==='a4'){
        // A4: 10 etiquetas por hoja (2 columnas x 5 filas) - Multi 3 Ref.10499 (99.1x57mm)
        // Márgenes: top/bottom=6mm, left/right=5.9mm, sin gap entre etiquetas
        // A4: márgenes en @page para que se repitan en TODAS las páginas
        // Multi 3 Ref.10499: 99.1x57mm, 2 col x 5 filas, márgenes top/bottom=6mm, left/right=5.9mm
        $pageStyle='@page{size:210mm 297mm;margin:6mm 5.9mm;} body{background:#fff;margin:0;padding:0;font-family:Arial,Helvetica,sans-serif;} .page{width:198.2mm;display:grid;grid-template-columns:99.1mm 99.1mm;grid-template-rows:57mm 57mm 57mm 57mm 57mm;gap:0;page-break-after:always;break-after:page;} .page:last-child{page-break-after:auto;break-after:auto;} .etiqueta{width:99.1mm;height:57mm;border:0.3px solid #ddd;padding:3px 5px;overflow:hidden;box-sizing:border-box;display:flex;flex-direction:column;gap:1px;break-inside:avoid;page-break-inside:avoid;}';
    } else {
        // Impresora de etiquetas: una por página 10x5cm
        $pageStyle='@page{size:100mm 50mm;margin:0;} body{background:#fff;padding:0;} .page{display:block;} .etiqueta{width:100mm;height:50mm;border:none;border-radius:0;padding:5px 6px;display:flex;flex-direction:column;gap:2px;page-break-after:always;overflow:hidden;}';
    }
    
    header('Content-Type: text/html; charset=UTF-8');
    echo '<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Etiquetas — '.htmlspecialchars($tarea['nombre']).'</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,Helvetica,sans-serif;}
'.$pageStyle.'
.etiqueta-inner{display:flex;flex-direction:row;gap:3px;height:100%;align-items:stretch;}
.etiqueta-left{flex:1;display:flex;flex-direction:column;gap:1px;min-width:0;overflow:hidden;}
.etiqueta-qr{display:flex;flex-direction:column;align-items:center;justify-content:center;flex-shrink:0;padding-left:3px;border-left:0.5px solid #e5e7eb;}
.logos-small{display:flex;align-items:center;gap:3px;margin-bottom:1px;}
.logos-small img{height:14px;object-fit:contain;}
.header{display:flex;justify-content:space-between;align-items:flex-start;}
.logos{display:flex;align-items:center;gap:4px;}
.nombre{font-size:11px;font-weight:700;color:#1a1a1a;line-height:1.2;margin-top:2px;}
.divider{height:1px;background:#e5e7eb;margin:3px 0;}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:2px 6px;}
.field{display:flex;flex-direction:column;}
.label{font-size:6.5px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.3px;}
.value{font-size:9px;font-weight:600;color:#1a1a1a;}
.value.mono{font-family:monospace;font-size:8px;color:#c0392b;}
.value.caducidad{color:#c0392b;}
.conserv{font-size:9px;font-weight:600;margin-top:2px;}
.restaurante{font-size:7.5px;color:#6b7280;}
.alergenos{display:flex;flex-wrap:wrap;gap:2px;margin-top:2px;}
.sin-alergenos{font-size:7.5px;color:#16a34a;margin-top:2px;}
@media screen{.etiqueta{border:1.5px solid #1a1a1a;border-radius:4px;margin:2px;width:374px;height:215px;}}
</style></head><body>
'.$pagesHtml.'
<script>window.onload=function(){window.print();}</script>
</body></html>';
    exit;
}

Response::error('Método no permitido',405);
