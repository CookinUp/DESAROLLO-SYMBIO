<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);$isSA=$user['role']==='superadmin';
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);

$carta=$isSA?Database::get('SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,bc.name as client_name,bc.logo_url as client_logo FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id LEFT JOIN business_clients bc ON r.business_client_id=bc.id WHERE c.id=? AND c.is_active=1',[$cartaId]):Database::get('SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,bc.name as client_name,bc.logo_url as client_logo FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id LEFT JOIN business_clients bc ON r.business_client_id=bc.id WHERE c.id=? AND c.client_id=? AND c.is_active=1',[$cartaId,$clientId]);
if(!$carta)Response::notFound('Carta no encontrada');

// Obtener fichas de la carta con sus datos APPCC
$fichas=Database::all("SELECT cf.ficha_id,ft.name as ficha_name,ft.portions,p.name as partida_name FROM carta_fichas cf JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id LEFT JOIN partidas p ON ft.partida_id=p.id WHERE cf.carta_id=? AND cf.is_active=1 ORDER BY p.name,ft.name",[$cartaId]);

function xeap($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$restaurantLogo=$carta['restaurant_logo']??'';
if($restaurantLogo&&!str_starts_with($restaurantLogo,'http'))$restaurantLogo='https://symbio.cookinup.es/uploads/'.$restaurantLogo;
$clientLogo=$carta['client_logo']??'';
if($clientLogo&&!str_starts_with($clientLogo,'http'))$clientLogo='https://symbio.cookinup.es/uploads/'.$clientLogo;
$clientName=$carta['client_name']??'';
$fechaHoy=date('d/m/Y');
$cartaNombre=$carta['nombre']??$carta['name']??'';

// Generar secciones APPCC por ficha
$fichasHtml='';
foreach($fichas as $ficha){
    $fichaId=(int)$ficha['ficha_id'];
    
    // Obtener fases APPCC v2 de la ficha
    // Solo usar APPCC v2 (generado automáticamente)
    $fases=Database::all("SELECT * FROM ficha_appcc_v2 WHERE ficha_id=? ORDER BY orden",[$fichaId]);
    
    if(empty($fases)) continue; // Saltar fichas sin APPCC
    
    // Alérgenos de la ficha (ingredientes directos + subrecetas)
    $alergenosSet=[];
    // 1. Ingredientes directos
    $ings=Database::all("SELECT DISTINCT a.name FROM ficha_ingredients fi JOIN products p ON fi.product_id=p.id JOIN product_allergens pa ON pa.product_id=p.id JOIN allergens a ON pa.allergen_id=a.id WHERE fi.ficha_id=? AND pa.contains=1",[$fichaId]);
    foreach($ings as $a) $alergenosSet[$a['name']]=1;
    // 2. Subrecetas en escandallo (sub_recipe_id)
    $subRecsEsc=Database::all("SELECT DISTINCT fi.sub_recipe_id FROM ficha_ingredients fi WHERE fi.ficha_id=? AND fi.sub_recipe_id IS NOT NULL",[$fichaId]);
    foreach($subRecsEsc as $sr){
        $subIngs=Database::all("SELECT DISTINCT a.name FROM base_recipe_ingredients bri JOIN products p ON bri.product_id=p.id JOIN product_allergens pa ON pa.product_id=p.id JOIN allergens a ON pa.allergen_id=a.id WHERE bri.base_recipe_id=? AND pa.contains=1",[$sr['sub_recipe_id']]);
        foreach($subIngs as $a) $alergenosSet[$a['name']]=1;
    }
    // 3. Subrecetas base vinculadas (ficha_base_recipes)
    $subRecsBase=Database::all("SELECT DISTINCT fbr.base_recipe_id FROM ficha_base_recipes fbr WHERE fbr.ficha_id=?",[$fichaId]);
    foreach($subRecsBase as $sr){
        $subIngs=Database::all("SELECT DISTINCT a.name FROM base_recipe_ingredients bri JOIN products p ON bri.product_id=p.id JOIN product_allergens pa ON pa.product_id=p.id JOIN allergens a ON pa.allergen_id=a.id WHERE bri.base_recipe_id=? AND pa.contains=1",[$sr['base_recipe_id']]);
        foreach($subIngs as $a) $alergenosSet[$a['name']]=1;
    }
    $alergenos=array_keys($alergenosSet);
    
    $alergenosStr=empty($alergenos)?'Sin alérgenos de declaración obligatoria':implode(', ',$alergenos);
    
    $fichasHtml.='<div class="ficha-section">
      <div class="ficha-header">
        <div>
          <h2>'.xeap($ficha['ficha_name']).'</h2>
          '.($ficha['partida_name']?'<span class="partida">'.xeap($ficha['partida_name']).'</span>':'').'
        </div>
        <div class="alergenos-badge">⚠️ '.xeap($alergenosStr).'</div>
      </div>';
    
    // Tabla de fases APPCC
    $fichasHtml.='<table class="appcc-table">
      <thead>
        <tr>
          <th style="width:12%">Fase</th>
          <th style="width:20%">Peligros</th>
          <th style="width:18%">Medidas preventivas</th>
          <th style="width:10%">¿PCC?</th>
          <th style="width:15%">Límite crítico</th>
          <th style="width:13%">Acción correctora</th>
          <th style="width:12%">Registro</th>
        </tr>
      </thead>
      <tbody>';
    
    foreach($fases as $fase){
        $esPcc=($fase['es_pcc']??0)?'<span class="pcc-si">✓ SÍ</span>':'<span class="pcc-no">NO</span>';
        $peligros=array_filter([
            $fase['peligro_biologico']??'' ? '🦠 '.($fase['peligro_biologico']??'') : '',
            $fase['peligro_quimico']??'' ? '⚗️ '.($fase['peligro_quimico']??'') : '',
            $fase['peligro_fisico']??'' ? '🔩 '.($fase['peligro_fisico']??'') : '',
        ]);
        $peligrosStr=implode('<br>',array_filter($peligros));
        
        $fichasHtml.='<tr'.($fase['es_pcc']?' class="pcc-row"':'').'>
          <td><strong>'.xeap($fase['fase_nombre']??$fase['step_type']??'').'</strong></td>
          <td>'.($peligrosStr?:'—').'</td>
          <td>'.xeap($fase['medidas_preventivas']??$fase['description']??'—').'</td>
          <td style="text-align:center">'.$esPcc.'</td>
          <td>'.xeap($fase['limite_critico']??'—').'</td>
          <td>'.xeap($fase['acciones_correctoras']??$fase['corrective_measures']??'—').'</td>
          <td style="font-size:8px">'.xeap($fase['registros_control']??'Registro APPCC').'</td>
        </tr>';
    }
    
    $fichasHtml.='</tbody></table></div>';
}

if(!$fichasHtml){
    $fichasHtml='<div style="text-align:center;padding:40px;color:#666;font-size:13px;">
        <p>⚠️ Ninguna ficha técnica de esta carta tiene fichas APPCC generadas.</p>
        <p style="margin-top:8px;font-size:11px;">Ve a cada ficha técnica → pestaña APPCC → Generar APPCC automático</p>
    </div>';
}

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Informe APPCC — <?=xeap($cartaNombre)?></title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,Helvetica,sans-serif;font-size:10px;color:#1a1a1a;background:#fff;padding:15px;}
.doc-header{border-bottom:3px solid #c0392b;padding-bottom:12px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:flex-start;}
.logos{display:flex;align-items:center;gap:10px;}
.logos img{height:28px;object-fit:contain;}
.title-block h1{font-size:16px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;}
.title-block .carta-name{font-size:13px;font-weight:700;color:#1a1a1a;margin-top:3px;}
.title-block p{font-size:9px;color:#666;margin-top:2px;}
.legal-note{background:#fff8e1;border:1px solid #f59e0b;border-radius:6px;padding:8px 12px;margin-bottom:14px;font-size:9px;color:#92400e;}
.legal-note strong{display:block;margin-bottom:3px;font-size:10px;}
.ficha-section{margin-bottom:20px;page-break-inside:avoid;}
.ficha-header{background:#1a1a1a;color:#fff;padding:8px 12px;border-radius:6px 6px 0 0;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;}
.ficha-header h2{font-size:11px;font-weight:700;text-transform:uppercase;}
.ficha-header .partida{font-size:9px;color:#c8a882;margin-top:2px;display:block;}
.alergenos-badge{font-size:8px;background:rgba(255,255,255,0.15);padding:3px 8px;border-radius:4px;max-width:300px;}
.appcc-table{width:100%;border-collapse:collapse;font-size:8.5px;}
.appcc-table th{background:#2d2d2d;color:#fff;padding:4px 6px;text-align:left;font-size:8px;text-transform:uppercase;letter-spacing:0.3px;}
.appcc-table td{padding:4px 6px;border-bottom:1px solid #f0f0f0;vertical-align:top;line-height:1.4;}
.appcc-table tr:nth-child(even) td{background:#fafafa;}
.pcc-row td{background:#fff5f5!important;}
.pcc-si{color:#c0392b;font-weight:700;}
.pcc-no{color:#666;}
.footer{margin-top:16px;border-top:1px solid #eee;padding-top:8px;display:flex;justify-content:space-between;align-items:center;}
.footer img{height:18px;opacity:0.5;}
.footer p{font-size:8px;color:#aaa;}
@media print{body{padding:6px;}@page{margin:8mm;size:A4 landscape;}.ficha-section{page-break-inside:avoid;}}
</style></head><body>
<div class="doc-header">
  <div>
    <div class="logos">
      <img src="<?=$logoSymbio?>" onerror="this.style.display='none'">
      <?php if($restaurantLogo): ?><img src="<?=xeap($restaurantLogo)?>" onerror="this.style.display='none'"><?php endif; ?>
      <?php if($clientLogo): ?><img src="<?=xeap($clientLogo)?>" onerror="this.style.display='none'"><?php endif; ?>
    </div>
    <div class="title-block" style="margin-top:8px">
      <h1>INFORME APPCC — ANÁLISIS DE PELIGROS</h1>
      <div class="carta-name"><?=xeap($cartaNombre)?></div>
      <p><?=xeap($carta['restaurant_name']??'')?> <?=$carta['restaurant_city']?' · '.xeap($carta['restaurant_city']):'';?> &nbsp;|&nbsp; <?=$fechaHoy?></p>
    </div>
  </div>
  <div style="text-align:right;font-size:9px;color:#666;">
    <p><strong><?=count($fichas)?> fichas técnicas</strong></p>
    <p>Reglamento CE 852/2004</p>
    <p>RD 3484/2000</p>
  </div>
</div>

<div class="legal-note">
  <strong>📋 Documento APPCC — Análisis de Peligros y Puntos de Control Crítico</strong>
  Este informe forma parte del Plan de Autocontrol del establecimiento conforme al Reglamento (CE) 852/2004 relativo a la higiene de los productos alimenticios. 
  Debe conservarse como registro del sistema APPCC y estar disponible para inspecciones sanitarias. 
  Fecha de elaboración: <?=$fechaHoy?> · Responsable: <?=xeap(trim(($user['firstName']??$user['first_name']??'').' '.($user['lastName']??$user['last_name']??'')))?>
</div>

<?=$fichasHtml?>

<div class="footer">
  <img src="<?=$logoSymbio?>" onerror="this.style.display='none'">
  <p>SYMBIO by CookinUp &mdash; Informe APPCC generado el <?=$fechaHoy?> &mdash; Documento confidencial</p>
</div>
<script>window.onload=function(){window.print();}</script>
</body></html>
