<?php
require_once __DIR__.'/config/bootstrap.php';

$lote = getParam('lote', '');
if (!$lote) {
    http_response_code(400);
    echo '<h1>Lote no especificado</h1>';
    exit;
}

// Buscar primero en el snapshot (etiquetas_generadas) — funciona aunque se elimine la tarea
$snap = null;
try {
    $snap = Database::get("SELECT * FROM etiquetas_generadas WHERE lote=? LIMIT 1", [$lote]);
} catch(Exception $e) { $snap = null; }

if ($snap) {
    // Usar datos del snapshot
    $tarea = [
        'nombre'              => $snap['nombre'],
        'op_fecha'            => $snap['elaborado'],
        'caducidad_manual'    => $snap['caduca'],
        'caducidad'           => $snap['caduca'],
        'conservacion'        => $snap['conservacion'],
        'ubicacion'           => $snap['zona_conservacion'],
        'temperatura_objetivo'=> $snap['temperatura_objetivo'],
        'chef_turno_nombre'   => $snap['chef_turno'],
        'restaurant_name'     => $snap['restaurant_name'],
        'restaurant_logo'     => $snap['restaurant_logo'],
        'restaurant_id'       => $snap['restaurant_id'],
        'base_recipe_id'      => null, // alérgenos ya en JSON
        'lote'                => $lote,
    ];
    // Alérgenos desde JSON del snapshot
    $alergenosSnap = json_decode($snap['alergenos_json'] ?? '[]', true) ?: [];
} else {
    $tarea = null;
    $alergenosSnap = null;
}

// Si no hay snapshot, buscar en la tarea original (legacy)
if (!$tarea) {
    $tareaOrig = Database::get("
        SELECT ot.*, o.restaurant_id, r.name as restaurant_name, r.logo_url as restaurant_logo,
               o.carta_id, o.fecha as op_fecha
        FROM operativa_tareas ot
        JOIN operativas_diarias o ON ot.operativa_id = o.id
        JOIN restaurants r ON o.restaurant_id = r.id
        WHERE ot.lote = ?
        LIMIT 1
    ", [$lote]);
    if ($tareaOrig) $tarea = $tareaOrig;
}

if (!$tarea) {
    http_response_code(404);
    header('Content-Type: text/html; charset=UTF-8');
    echo '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Etiqueta no encontrada</title>
    <style>body{font-family:Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f5f0eb;}
    .box{text-align:center;padding:32px;background:#fff;border-radius:16px;box-shadow:0 4px 20px rgba(0,0,0,0.1);}
    h1{color:#c0392b;font-size:20px;} p{color:#666;font-size:14px;}</style>
    </head><body><div class="box">
    <p style="font-size:48px">🔍</p>
    <h1>Etiqueta no encontrada</h1>
    <p>Lote: <strong>'.htmlspecialchars($lote).'</strong></p>
    <p>Este lote no existe en el sistema o ha sido eliminado.</p>
    <img src="https://symbio.cookinup.es/logo-symbio.png" style="height:24px;margin-top:16px;opacity:0.4">
    </div></body></html>';
    exit;
}

// Alérgenos: usar snapshot si existe, si no buscar en BD
$alergenos = [];
if ($alergenosSnap !== null) {
    $alergenos = $alergenosSnap;
} elseif (!empty($tarea['base_recipe_id'])) {
    $alergenos = Database::all("
        SELECT DISTINCT a.name, a.icon_file
        FROM base_recipe_ingredients bri
        JOIN product_allergens pa ON pa.product_id = bri.product_id
        JOIN allergens a ON pa.allergen_id = a.id
        WHERE bri.base_recipe_id = ? AND pa.contains = 1
        ORDER BY a.sort_order
    ", [$tarea['base_recipe_id']]);
}

// Datos de conservación
$conserv = $tarea['conservacion'] ?? '';
$conservIcon = '🌡️'; $conservColor = '#666'; $conservBg = '#f9f9f9';
if (stripos($conserv, 'congel') !== false) { $conservIcon = '❄️'; $conservColor = '#1e40af'; $conservBg = '#eff6ff'; }
elseif (stripos($conserv, 'refrig') !== false || stripos($conserv, 'frio') !== false || stripos($conserv, 'cámara') !== false) { $conservIcon = '🧊'; $conservColor = '#0891b2'; $conservBg = '#f0f9ff'; }
elseif (stripos($conserv, 'seco') !== false || stripos($conserv, 'ambiente') !== false) { $conservIcon = '📦'; $conservColor = '#92400e'; $conservBg = '#fffbeb'; }

$caducidad = $tarea['caducidad_manual'] ?? $tarea['caducidad'] ?? null;
$chef = trim($tarea['chef_turno_nombre'] ?? '');
$restaurantLogo = $tarea['restaurant_logo'] ?? '';
if ($restaurantLogo && !str_starts_with($restaurantLogo, 'http')) {
    $restaurantLogo = 'https://symbio.cookinup.es/uploads/' . $restaurantLogo;
}

// Calcular días hasta caducidad
$diasCaducidad = null;
$caducidadColor = '#27ae60';
if ($caducidad) {
    $hoy = new DateTime();
    $cad = new DateTime($caducidad);
    $diasCaducidad = $hoy->diff($cad)->days * ($hoy > $cad ? -1 : 1);
    if ($diasCaducidad < 0) $caducidadColor = '#c0392b';
    elseif ($diasCaducidad <= 1) $caducidadColor = '#e67e22';
    elseif ($diasCaducidad <= 3) $caducidadColor = '#f39c12';
}

function xe($v) { return htmlspecialchars((string)$v, ENT_QUOTES, 'UTF-8'); }

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title><?=xe($tarea['nombre'])?> — Etiqueta SYMBIO</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;background:#f5f0eb;min-height:100vh;padding:16px;}
.card{max-width:480px;margin:0 auto;background:#fff;border-radius:20px;box-shadow:0 4px 24px rgba(0,0,0,0.1);overflow:hidden;}
.header{background:#1a1a1a;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;}
.header-logos{display:flex;align-items:center;gap:10px;}
.header-logos img{height:32px;object-fit:contain;}
.lote-badge{background:#c0392b;color:#fff;font-size:11px;font-weight:700;padding:4px 10px;border-radius:20px;font-family:monospace;letter-spacing:0.5px;}
.body{padding:20px;}
.nombre{font-size:20px;font-weight:800;color:#1a1a1a;line-height:1.2;margin-bottom:16px;}
.restaurante{font-size:13px;color:#888;margin-top:-12px;margin-bottom:16px;}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;}
.field{background:#f9f6f3;border-radius:10px;padding:10px 12px;}
.field-label{font-size:10px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;margin-bottom:3px;}
.field-value{font-size:15px;font-weight:700;color:#1a1a1a;}
.field-value.mono{font-family:monospace;font-size:13px;color:#c0392b;}
.conserv-box{border-radius:12px;padding:12px 16px;margin-bottom:16px;display:flex;align-items:center;gap:10px;}
.conserv-icon{font-size:28px;}
.conserv-text{font-size:14px;font-weight:700;}
.alergenos-section{margin-bottom:16px;}
.alergenos-title{font-size:11px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;margin-bottom:8px;}
.alergenos-list{display:flex;flex-wrap:wrap;gap:6px;}
.alergen-badge{display:inline-flex;align-items:center;gap:4px;background:#fef3c7;border:1px solid #f59e0b;border-radius:8px;padding:4px 8px;font-size:12px;color:#92400e;font-weight:600;}
.alergen-badge img{height:16px;width:16px;object-fit:contain;}
.sin-alergenos{font-size:13px;color:#27ae60;font-weight:600;}
.chef-box{background:#f0f4ff;border-radius:10px;padding:10px 14px;font-size:13px;color:#1e40af;font-weight:600;margin-bottom:16px;}
.footer{background:#f9f6f3;padding:12px 20px;text-align:center;border-top:1px solid #e8ddd4;}
.footer img{height:18px;opacity:0.4;}
.footer p{font-size:10px;color:#aaa;margin-top:4px;}
.caducidad-alerta{font-size:11px;font-weight:600;margin-top:3px;}
</style>
</head>
<body>
<div class="card">
  <div class="header">
    <div class="header-logos">
      <?php if($restaurantLogo):?>
        <img src="<?=xe($restaurantLogo)?>" onerror="this.style.display='none'" alt="<?=xe($tarea['restaurant_name'])?>">
      <?php endif;?>
      <img src="https://symbio.cookinup.es/logo-symbio.png" onerror="this.style.display='none'" alt="SYMBIO" style="height:20px;opacity:0.7">
    </div>
    <span class="lote-badge"><?=xe($lote)?></span>
  </div>

  <div class="body">
    <div class="nombre"><?=xe($tarea['nombre'])?></div>
    <?php if($tarea['restaurant_name']):?>
      <div class="restaurante">📍 <?=xe($tarea['restaurant_name'])?></div>
    <?php endif;?>

    <div class="grid">
      <div class="field">
        <div class="field-label">Elaborado</div>
        <div class="field-value"><?=$tarea['op_fecha']?date('d/m/Y',strtotime($tarea['op_fecha'])):'—'?></div>
      </div>
      <div class="field">
        <div class="field-label">Caduca</div>
        <div class="field-value" style="color:<?=$caducidadColor?>">
          <?=$caducidad?date('d/m/Y',strtotime($caducidad)):'No especificada'?>
        </div>
        <?php if($diasCaducidad!==null):?>
          <div class="caducidad-alerta" style="color:<?=$caducidadColor?>">
            <?php if($diasCaducidad<0): echo '⚠️ Caducado hace '.abs($diasCaducidad).' día(s)';
            elseif($diasCaducidad===0): echo '⚠️ Caduca hoy';
            elseif($diasCaducidad===1): echo '⚠️ Caduca mañana';
            else: echo '✓ '.($diasCaducidad).' días restantes'; endif;?>
          </div>
        <?php endif;?>
      </div>
    </div>

    <?php if($conserv):?>
    <div class="conserv-box" style="background:<?=$conservBg?>;border:1px solid <?=$conservColor?>30;">
      <span class="conserv-icon"><?=$conservIcon?></span>
      <div>
        <div class="conserv-text" style="color:<?=$conservColor?>"><?=xe($conserv)?></div>
        <?php 
          $zonaConserv = $tarea['ubicacion'] ?? '';
          $zonaLabel = '';
          if($zonaConserv === 'congelador') $zonaLabel = '❄️ Zona: Congelador';
          elseif($zonaConserv === 'camara') $zonaLabel = '🧊 Zona: Cámara frigorífica';
          elseif($zonaConserv === 'almacen_seco') $zonaLabel = '📦 Zona: Almacén seco';
          elseif($zonaConserv) $zonaLabel = '📍 Zona: '.ucfirst($zonaConserv);
        ?>
        <?php if($zonaLabel):?>
          <div style="font-size:12px;color:<?=$conservColor?>;font-weight:600;margin-top:2px;"><?=xe($zonaLabel)?></div>
        <?php endif;?>
        <?php if($tarea['temperatura_objetivo']):?>
          <div style="font-size:12px;color:<?=$conservColor?>;opacity:0.8"><?=xe($tarea['temperatura_objetivo'])?></div>
        <?php endif;?>
      </div>
    </div>
    <?php endif;?>

    <?php if($chef):?>
    <div class="chef-box">👨‍🍳 Chef de turno: <?=xe($chef)?></div>
    <?php endif;?>

    <div class="alergenos-section">
      <div class="alergenos-title">Alérgenos</div>
      <?php if(!empty($alergenos)):?>
        <div class="alergenos-list">
          <?php foreach($alergenos as $a):?>
            <span class="alergen-badge">
              <?php if($a['icon_file']):?>
                <img src="https://symbio.cookinup.es/assets/alergenos/<?=xe($a['icon_file'])?>" onerror="this.style.display='none'">
              <?php endif;?>
              <?=xe($a['name'])?>
            </span>
          <?php endforeach;?>
        </div>
      <?php else:?>
        <div class="sin-alergenos">✓ Sin alérgenos de declaración obligatoria</div>
      <?php endif;?>
    </div>
  </div>

  <div class="footer">
    <img src="https://symbio.cookinup.es/logo-symbio.png" onerror="this.style.display='none'">
    <p>Trazabilidad SYMBIO by CookinUp · <?=date('d/m/Y H:i')?></p>
  </div>
</div>
</body>
</html>
