<?php
require_once __DIR__.'/../config/bootstrap.php';

$tokenFromGet = urldecode(getParam('token', ''));
if ($tokenFromGet) {
    $payload = JWT::decode($tokenFromGet, JWT_SECRET);
    if (!$payload || isset($payload['_expired'])) Response::unauthorized('Token invalido');
    $user = $payload;
} else {
    $user = Auth::authenticate();
}
$clientId = (int)($user['clientId'] ?? 0);
$posicion = max(1, min(10, (int)($_GET['posicion'] ?? 1)));

// Parsear items: items[]=tareaId:cantidad:caducidad
$items = $_GET['items'] ?? [];
if (!is_array($items)) $items = [$items];

if (empty($items)) {
    Response::error('No hay etiquetas en la cola', 400);
}

$logoSymbio = 'https://symbio.cookinup.es/logo-symbio.png';

// Generar todas las etiquetas
$todasEtiquetas = [];

foreach ($items as $item) {
    $parts = explode(':', $item, 3);
    $tareaId = (int)($parts[0] ?? 0);
    $cantidad = max(1, (int)($parts[1] ?? 1));
    $caducidadManual = urldecode($parts[2] ?? '');

    if (!$tareaId) continue;

    $tarea = Database::get("
        SELECT ot.*, o.restaurant_id, r.name as restaurant_name, r.logo_url as restaurant_logo,
               o.fecha as op_fecha, o.chef_turno_nombre
        FROM operativa_tareas ot
        JOIN operativas_diarias o ON ot.operativa_id = o.id
        JOIN restaurants r ON o.restaurant_id = r.id
        WHERE ot.id = ? AND r.client_id = ?
    ", [$tareaId, $clientId]);

    if (!$tarea) continue;

    // Generar lote si no existe
    $lote = $tarea['lote'] ?? '';
    if (!$lote) {
        $prefix = strtoupper(substr(preg_replace('/[^A-Za-z]/', '', $tarea['restaurant_name'] ?? 'SB'), 0, 2));
        $lote = $prefix . date('Ymd') . '-' . str_pad($tareaId, 4, '0', STR_PAD_LEFT);
    }

    $caducidad = $caducidadManual ?: ($tarea['caducidad_manual'] ?? $tarea['caducidad'] ?? null);
    $chef = trim($tarea['chef_turno_nombre'] ?? '');

    // Conservación
    $conserv = $tarea['conservacion'] ?? '';
    $conservIcon = '🌡️'; $conservColor = '#666';
    if (stripos($conserv, 'congel') !== false) { $conservIcon = '❄️'; $conservColor = '#1e40af'; }
    elseif (stripos($conserv, 'refrig') !== false || stripos($conserv, 'frio') !== false) { $conservIcon = '🧊'; $conservColor = '#0891b2'; }
    elseif (stripos($conserv, 'seco') !== false || stripos($conserv, 'ambiente') !== false) { $conservIcon = '📦'; $conservColor = '#92400e'; }
    $tempObj = $tarea['temperatura_objetivo'] ?? '';

    // Logo restaurante
    $restaurantLogo = $tarea['restaurant_logo'] ?? '';
    if ($restaurantLogo && !str_starts_with($restaurantLogo, 'http')) {
        $restaurantLogo = 'https://symbio.cookinup.es/uploads/' . $restaurantLogo;
    }

    // Alérgenos: por receta base si tiene, si no por nombre del producto/elaboración
    $alergenos = [];
    if (!empty($tarea['base_recipe_id'])) {
        $alergenos = Database::all("
            SELECT DISTINCT a.name, a.icon_file
            FROM base_recipe_ingredients bri
            JOIN product_allergens pa ON pa.product_id = bri.product_id
            JOIN allergens a ON pa.allergen_id = a.id
            WHERE bri.base_recipe_id = ? AND pa.contains = 1
            ORDER BY a.sort_order
        ", [$tarea['base_recipe_id']]);
    }
    // Fallback para mise en place sin receta: buscar por nombre
    if(empty($alergenos) && !empty($tarea['nombre'])){
        $prod=Database::get("SELECT id FROM products WHERE (name=? OR name LIKE ?) AND is_active=1 LIMIT 1",
            [$tarea['nombre'],'%'.substr($tarea['nombre'],0,15).'%']);
        if($prod){
            $ings2=Database::all("SELECT DISTINCT a.name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=? AND pa.contains=1 ORDER BY a.sort_order",[$prod['id']]);
            if(!empty($ings2)) $alergenos=$ings2;
        }
        if(empty($alergenos)){
            $clientId=(int)($user['clientId']??0);
            $recipe=Database::get("SELECT id FROM base_recipes WHERE name=? AND client_id=? AND is_active=1 LIMIT 1",[$tarea['nombre'],$clientId]);
            if($recipe){
                $ings3=Database::all("SELECT DISTINCT a.name,a.icon_file FROM base_recipe_ingredients bri JOIN products p ON bri.product_id=p.id JOIN product_allergens pa ON pa.product_id=p.id JOIN allergens a ON pa.allergen_id=a.id WHERE bri.base_recipe_id=? AND pa.contains=1 ORDER BY a.sort_order",[$recipe['id']]);
                if(!empty($ings3)) $alergenos=$ings3;
            }
        }
    }

    $alergenosHtml = '';
    foreach ($alergenos as $a) {
        $icon = $a['icon_file'] ? '<img src="https://symbio.cookinup.es/assets/alergenos/' . htmlspecialchars($a['icon_file']) . '" style="height:12px;width:12px;object-fit:contain;vertical-align:middle" onerror="this.style.display=\'none\'"> ' : '';
        $alergenosHtml .= '<span style="display:inline-flex;align-items:center;gap:2px;background:#fef3c7;border:1px solid #f59e0b;border-radius:3px;padding:1px 4px;font-size:7px;color:#92400e;margin:1px">' . $icon . htmlspecialchars($a['name']) . '</span>';
    }

    // QR
    $qrPublicUrl = 'https://symbio.cookinup.es/api/etiqueta-publica?lote=' . urlencode($lote);
    $qrUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' . urlencode($qrPublicUrl);

    // SNAPSHOT: guardar en etiquetas_generadas para que el QR funcione siempre
    $caducidadSnap = $tarea['caducidad_manual'] ?? $tarea['caducidad'] ?? null;
    $alergenosSnap = [];
    if(!empty($tarea['base_recipe_id'])){
        $alergenosSnap=Database::all("SELECT DISTINCT a.name,a.icon_file FROM base_recipe_ingredients bri JOIN products p ON bri.product_id=p.id JOIN product_allergens pa ON pa.product_id=p.id JOIN allergens a ON pa.allergen_id=a.id WHERE bri.base_recipe_id=? AND pa.contains=1",[$tarea['base_recipe_id']]);
    }
    if(empty($alergenosSnap)&&!empty($tarea['nombre'])){
        $prod=Database::get("SELECT id FROM products WHERE (name=? OR name LIKE ?) AND is_active=1 LIMIT 1",[$tarea['nombre'],'%'.substr($tarea['nombre'],0,15).'%']);
        if($prod) $alergenosSnap=Database::all("SELECT DISTINCT a.name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=? AND pa.contains=1",[$prod['id']]);
    }
    $restLogoSnap=$tarea['restaurant_logo']??'';
    if($restLogoSnap&&!str_starts_with($restLogoSnap,'http'))$restLogoSnap='https://symbio.cookinup.es/uploads/'.$restLogoSnap;
    try {
        Database::run("INSERT INTO etiquetas_generadas (lote,client_id,restaurant_id,tarea_id,nombre,elaborado,caduca,conservacion,zona_conservacion,temperatura_objetivo,chef_turno,restaurant_name,restaurant_logo,alergenos_json,cantidad) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE caduca=VALUES(caduca),cantidad=VALUES(cantidad),alergenos_json=VALUES(alergenos_json),zona_conservacion=VALUES(zona_conservacion)",
            [$lote,$clientId,$tarea['restaurant_id']??null,$tarea['id']??null,$tarea['nombre'],$tarea['op_fecha']??null,$caducidadSnap,$tarea['conservacion']??null,$tarea['ubicacion']??null,$tarea['temperatura_objetivo']??null,trim($tarea['chef_turno_nombre']??''),$tarea['restaurant_name']??null,$restLogoSnap,json_encode($alergenosSnap,JSON_UNESCAPED_UNICODE),$cantidad]);
    } catch(Exception $e){ /* tabla puede no existir aún */ }

    // Logos
    if ($restaurantLogo) {
        $logosHtml = '<img src="' . htmlspecialchars($restaurantLogo) . '" style="height:14px;max-width:60px;object-fit:contain" onerror="this.style.display=\'none\'">';
        $logosHtml .= ' <img src="' . $logoSymbio . '" style="height:10px;object-fit:contain;opacity:0.5" onerror="this.style.display=\'none\'">';
    } else {
        $logosHtml = '<img src="' . $logoSymbio . '" style="height:14px;object-fit:contain" onerror="this.style.display=\'none\'">';
    }

    // Generar N etiquetas para esta tarea
    for ($i = 0; $i < $cantidad; $i++) {
        $todasEtiquetas[] = '
        <div class="etiqueta">
          <div class="etiqueta-inner">
            <div class="etiqueta-left">
              <div class="logos-small">' . $logosHtml . '</div>
              <div class="nombre">' . htmlspecialchars($tarea['nombre']) . '</div>
              <div class="divider"></div>
              <div class="grid2">
                <div class="field"><span class="label">Lote</span><span class="value mono">' . $lote . '</span></div>
                <div class="field"><span class="label">Elaborado</span><span class="value">' . ($tarea['op_fecha'] ? date('d/m/Y', strtotime($tarea['op_fecha'])) : '—') . '</span></div>
                <div class="field"><span class="label">Chef turno</span><span class="value">' . htmlspecialchars($chef ?: ' — ') . '</span></div>
                <div class="field"><span class="label">Caduca</span><span class="value caducidad">' . ($caducidad ? date('d/m/Y', strtotime($caducidad)) : '___/___/______') . '</span></div>
              </div>
              <div class="conserv" style="color:' . $conservColor . '">
                ' . $conservIcon . ' ' . htmlspecialchars($conserv ?: ' — ') . ($tempObj ? ' · ' . $tempObj : '') . '
              </div>
              <div class="restaurante">' . htmlspecialchars($tarea['restaurant_name'] ?? '') . '</div>
              ' . ($alergenosHtml ? '<div class="alergenos">' . $alergenosHtml . '</div>' : '<div class="sin-alergenos">✓ Sin alérgenos</div>') . '
            </div>
            <div class="etiqueta-qr">
              <img src="' . $qrUrl . '" style="width:82px;height:82px;display:block" alt="QR">
              <div style="font-size:5.5px;text-align:center;color:#9ca3af;margin-top:2px;line-height:1.3">Escanea<br>para info</div>
            </div>
          </div>
        </div>';
    }
}

// Añadir etiquetas vacías para las posiciones anteriores a posicion
$etiquetasVacias = '';
for ($i = 1; $i < $posicion; $i++) {
    $etiquetasVacias .= '<div class="etiqueta etiqueta-vacia"></div>';
}

header('Content-Type: text/html; charset=UTF-8');
echo '<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Cola de etiquetas A4</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,Helvetica,sans-serif;background:#fff;margin:0;padding:6mm 5.9mm;}
@page{size:210mm 297mm;margin:6mm 5.9mm;}
body{margin:0;padding:0;}
.page{display:grid;grid-template-columns:99.1mm 99.1mm;grid-template-rows:57mm 57mm 57mm 57mm 57mm;gap:0;width:198.2mm;page-break-after:always;break-after:page;}
.page:last-child{page-break-after:auto;break-after:auto;}
.etiqueta{width:99.1mm;height:57mm;border:0.3px solid #ccc;border-radius:0;padding:3px 5px;display:flex;flex-direction:column;gap:1px;break-inside:avoid;page-break-inside:avoid;overflow:hidden;box-sizing:border-box;}
.etiqueta-vacia{width:99.1mm;height:57mm;border:0.3px dashed #eee;box-sizing:border-box;}
.etiqueta-inner{display:flex;flex-direction:row;gap:3px;height:100%;align-items:stretch;}
.etiqueta-left{flex:1;display:flex;flex-direction:column;gap:1px;min-width:0;overflow:hidden;}
.etiqueta-qr{display:flex;flex-direction:column;align-items:center;justify-content:center;flex-shrink:0;padding-left:3px;border-left:0.5px solid #e5e7eb;}
.logos-small{display:flex;align-items:center;gap:3px;margin-bottom:1px;}
.logos-small img{height:14px;object-fit:contain;}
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
@media screen{body{background:#f0f0f0;padding:8px;} .page{background:#fff;margin:0 auto;width:210mm;} .etiqueta{border:1.5px solid #1a1a1a;border-radius:4px;margin:2px;} .etiqueta-vacia{background:#f9f9f9;}}
</style></head><body>
<div class="page">' . $etiquetasVacias . implode('', $todasEtiquetas) . '</div>
<script>window.onload=function(){window.print();}</script>
</body></html>';
exit;
