<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=urldecode(getParam('token',''));
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??0);
$type=getParam('type','recipe');
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);

if($type==='recipe'){
    $entity=Database::get("SELECT br.*,brf.name as family_name FROM base_recipes br LEFT JOIN base_recipe_families brf ON br.family_id=brf.id WHERE br.id=? AND br.client_id=? AND br.is_active=1",[$id,$clientId]);
    $table='base_recipe_appcc_v2';$fk='base_recipe_id';
}else{
    $entity=Database::get("SELECT ft.*,p.name as partida_name FROM fichas_tecnicas ft LEFT JOIN partidas p ON ft.partida_id=p.id WHERE ft.id=? AND ft.client_id=? AND ft.is_active=1",[$id,$clientId]);
    $table='ficha_appcc_v2';$fk='ficha_id';
}
if(!$entity)Response::notFound('Entidad no encontrada');

$fases=Database::all("SELECT * FROM $table WHERE $fk=? ORDER BY orden",[$id]);
if(empty($fases))Response::error('No hay fases APPCC. Genera el APPCC primero.',400);

try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronomicos'];

try{$adminUser=Database::get("SELECT u.first_name,u.last_name,u.avatar_url,c.company_name as client_company,c.logo_url as client_logo FROM users u LEFT JOIN clients c ON u.client_id=c.id WHERE u.client_id=? AND u.role='admin' LIMIT 1",[$clientId]);}catch(Exception $e){$adminUser=null;}
$adminCompany=$adminUser?($adminUser['client_company']??''):$emp['company_name'];
$adminLogo=$adminUser?(($adminUser['client_logo']??'')?:($adminUser['avatar_url']??'')):'';
$logoCookinup='https://symbio.cookinup.es/logo-cookinup.png';

$restaurantLogo='';$restaurantName='';
try{
    if($type==='recipe'){
        $rest=Database::get("SELECT r.name,r.logo_url,NULL as bc_logo FROM restaurants r WHERE r.client_id=? AND r.is_active=1 ORDER BY r.id LIMIT 1",[$clientId]);
    }else{
        $rest=Database::get("SELECT r.name,r.logo_url,bc.logo_url as bc_logo FROM fichas_tecnicas ft JOIN restaurants r ON ft.restaurant_id=r.id LEFT JOIN business_clients bc ON r.business_client_id=bc.id WHERE ft.id=? LIMIT 1",[$id]);
        if(!$rest)$rest=Database::get("SELECT r.name,r.logo_url,NULL as bc_logo FROM restaurants r WHERE r.client_id=? AND r.is_active=1 ORDER BY r.id LIMIT 1",[$clientId]);
    }
    if($rest){
        $restaurantLogo=$rest['logo_url']??'';
        $restaurantName=$rest['name']??'';
        if(!empty($rest['bc_logo']))$adminLogo=$rest['bc_logo'];
    }
}catch(Exception $e){}

function xe($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$fechaHoy=date('d/m/Y');
$nombreReceta=xe($entity['name']??'');

// Calcular alergenos
$allergensSeen=[];
$addAllergen=function($productId) use(&$allergensSeen){
    if(!$productId)return;
    try{
        $pas=Database::all("SELECT pa.allergen_id,pa.contains,pa.traces,pa.may_contain,a.name as allergen_name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$productId]);
        foreach($pas as $pa){
            $aid=$pa['allergen_id'];
            if(!isset($allergensSeen[$aid])){$allergensSeen[$aid]=['allergen_name'=>$pa['allergen_name'],'icon_file'=>$pa['icon_file']??'','contains'=>0,'traces'=>0,'may_contain'=>0];}
            if($pa['contains'])$allergensSeen[$aid]['contains']=1;
            elseif($pa['traces']&&!$allergensSeen[$aid]['contains'])$allergensSeen[$aid]['traces']=1;
            elseif($pa['may_contain']&&!$allergensSeen[$aid]['contains']&&!$allergensSeen[$aid]['traces'])$allergensSeen[$aid]['may_contain']=1;
        }
    }catch(Exception $e){}
};

if($type==='recipe'){
    $ings=Database::all("SELECT product_id,sub_recipe_id FROM base_recipe_ingredients WHERE base_recipe_id=?",[$id]);
    foreach($ings as $ing){
        $addAllergen($ing['product_id']);
        if($ing['sub_recipe_id']){
            $subIngs=Database::all("SELECT product_id FROM base_recipe_ingredients WHERE base_recipe_id=? AND product_id IS NOT NULL",[$ing['sub_recipe_id']]);
            foreach($subIngs as $si)$addAllergen($si['product_id']);
        }
    }
}else{
    $ings=Database::all("SELECT product_id,sub_recipe_id FROM ficha_ingredients WHERE ficha_id=?",[$id]);
    foreach($ings as $ing){
        $addAllergen($ing['product_id']);
        if($ing['sub_recipe_id']){
            $subIngs=Database::all("SELECT product_id FROM base_recipe_ingredients WHERE base_recipe_id=? AND product_id IS NOT NULL",[$ing['sub_recipe_id']]);
            foreach($subIngs as $si)$addAllergen($si['product_id']);
        }
    }
    $fbrs=Database::all("SELECT base_recipe_id FROM ficha_base_recipes WHERE ficha_id=?",[$id]);
    foreach($fbrs as $fbr){
        $subIngs=Database::all("SELECT product_id FROM base_recipe_ingredients WHERE base_recipe_id=? AND product_id IS NOT NULL",[$fbr['base_recipe_id']]);
        foreach($subIngs as $si)$addAllergen($si['product_id']);
    }
}

$baseUrl='https://symbio.cookinup.es/assets/alergenos/';
$containsArr=array_filter($allergensSeen,fn($a)=>$a['contains']);
$tracesArr=array_filter($allergensSeen,fn($a)=>$a['traces']&&!$a['contains']);
$allergenHtml='';
if($containsArr){
    $allergenHtml.='<div style="margin-bottom:6px"><strong style="color:#c0392b">Contiene:</strong> ';
    foreach($containsArr as $a){
        $iconFile=$a['icon_file']??'';
        $icon=$iconFile?'<img src="'.$baseUrl.$iconFile.'" style="height:16px;vertical-align:middle;margin-right:3px" onerror="this.style.display:none">':'';
        $allergenHtml.='<span style="display:inline-flex;align-items:center;background:#fee2e2;border-radius:4px;padding:2px 6px;margin:2px;font-size:8px">'.$icon.xe($a['allergen_name']).'</span>';
    }
    $allergenHtml.='</div>';
}
if($tracesArr){
    $allergenHtml.='<div><strong style="color:#e67e22">Trazas de:</strong> ';
    foreach($tracesArr as $a){
        $iconFile=$a['icon_file']??'';
        $icon=$iconFile?'<img src="'.$baseUrl.$iconFile.'" style="height:16px;vertical-align:middle;margin-right:3px" onerror="this.style.display:none">':'';
        $allergenHtml.='<span style="display:inline-flex;align-items:center;background:#fef3c7;border-radius:4px;padding:2px 6px;margin:2px;font-size:8px">'.$icon.xe($a['allergen_name']).'</span>';
    }
    $allergenHtml.='</div>';
}
if(!$allergenHtml)$allergenHtml='<p style="color:#27ae60;font-weight:600;font-size:9px">&#10003; Sin alergenos de declaracion obligatoria</p>';

// Generar HTML de fases
$fasesHtml='';
foreach($fases as $i=>$f){
    $pcc=$f['es_pcc']?'<span style="background:#c0392b;color:#fff;padding:2px 8px;border-radius:4px;font-size:9px;font-weight:700">SI</span>':'<span style="background:#888;color:#fff;padding:2px 8px;border-radius:4px;font-size:9px">NO</span>';
    $fasesHtml.='
    <div class="fase-card">
      <div class="fase-header">
        <div class="fase-num">'.($i+1).'</div>
        <div class="fase-title">
          <span class="fase-codigo">'.xe($f['fase_codigo']).'</span>
          <span class="fase-nombre">'.xe($f['fase_nombre']).'</span>
        </div>
        <div class="pcc-badge">PCC: '.$pcc.'</div>
      </div>
      '.($f['descripcion_control']?'<p class="fase-desc">'.xe($f['descripcion_control']).'</p>':'').'
      <div class="bloque-grid">
        <div class="bloque">
          <div class="bloque-title">PELIGROS IDENTIFICADOS</div>
          '.($f['peligro_biologico']?'<div class="peligro bio"><span>BIOLOGICO:</span> '.xe($f['peligro_biologico']).'</div>':'').'
          '.($f['peligro_quimico']?'<div class="peligro qui"><span>QUIMICO:</span> '.xe($f['peligro_quimico']).'</div>':'').'
          '.($f['peligro_fisico']?'<div class="peligro fis"><span>FISICO:</span> '.xe($f['peligro_fisico']).'</div>':'').'
          '.($f['medidas_preventivas']?'<div class="field"><span>MEDIDAS PREVENTIVAS:</span> '.xe($f['medidas_preventivas']).'</div>':'').'
          <div class="field-row">
            '.($f['frecuencia_medidas']?'<div class="field"><span>FRECUENCIA:</span> '.xe($f['frecuencia_medidas']).'</div>':'').'
            '.($f['responsable_medidas']?'<div class="field"><span>RESPONSABLE:</span> '.xe($f['responsable_medidas']).'</div>':'').'
          </div>
        </div>
        <div class="bloque">
          <div class="bloque-title">DETERMINACION DE PCC</div>
          '.($f['justificacion_pcc']?'<div class="field"><span>JUSTIFICACION:</span> '.xe($f['justificacion_pcc']).'</div>':'').'
          '.($f['limite_critico']?'<div class="field highlight"><span>LIMITE CRITICO:</span> '.xe($f['limite_critico']).'</div>':'').'
          '.($f['metodo_control']?'<div class="field"><span>METODO CONTROL:</span> '.xe($f['metodo_control']).'</div>':'').'
          <div class="field-row">
            '.($f['frecuencia_control']?'<div class="field"><span>FRECUENCIA:</span> '.xe($f['frecuencia_control']).'</div>':'').'
            '.($f['responsable_control']?'<div class="field"><span>RESPONSABLE:</span> '.xe($f['responsable_control']).'</div>':'').'
          </div>
          '.($f['acciones_correctoras']?'<div class="field"><span>ACCIONES CORRECTORAS:</span> '.xe($f['acciones_correctoras']).'</div>':'').'
          '.($f['registros_control']?'<div class="field"><span>REGISTROS:</span> '.xe($f['registros_control']).'</div>':'').'
        </div>
        <div class="bloque">
          <div class="bloque-title">VERIFICACION Y OBSERVACIONES</div>
          '.($f['responsable_verificacion']?'<div class="field"><span>RESPONSABLE:</span> '.xe($f['responsable_verificacion']).'</div>':'').'
          '.($f['metodo_verificacion']?'<div class="field"><span>METODO:</span> '.xe($f['metodo_verificacion']).'</div>':'').'
          '.($f['frecuencia_verificacion']?'<div class="field"><span>FRECUENCIA:</span> '.xe($f['frecuencia_verificacion']).'</div>':'').'
          '.($f['registros_verificacion']?'<div class="field"><span>REGISTROS:</span> '.xe($f['registros_verificacion']).'</div>':'').'
          '.($f['procedimientos_verificacion']?'<div class="field"><span>PROCEDIMIENTOS:</span> '.xe($f['procedimientos_verificacion']).'</div>':'').'
          '.($f['observaciones']?'<div class="field obs"><span>OBSERVACIONES:</span> '.xe($f['observaciones']).'</div>':'').'
        </div>
      </div>
    </div>';
}

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>APPCC - <?=$nombreReceta?></title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,Helvetica,sans-serif;font-size:9px;color:#1a1a1a;background:#fff;padding:16px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:10px;margin-bottom:14px;}
.header-left p{font-size:8px;color:#888;margin-top:3px;}
.header-right{text-align:right;}
.header-right h1{font-size:14px;font-weight:700;color:#c0392b;text-transform:uppercase;}
.header-right h2{font-size:11px;font-weight:700;margin-top:2px;}
.header-right p{font-size:8px;color:#666;margin-top:2px;}
.fase-card{border:1px solid #e0e0e0;border-radius:6px;margin-bottom:12px;overflow:hidden;page-break-inside:avoid;}
.fase-header{background:#1a1a1a;color:#fff;display:flex;align-items:center;gap:8px;padding:6px 10px;}
.fase-num{background:#c0392b;color:#fff;width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:10px;flex-shrink:0;}
.fase-title{flex:1;}
.fase-codigo{background:#c0392b;color:#fff;padding:1px 6px;border-radius:3px;font-size:8px;font-weight:700;margin-right:6px;}
.fase-nombre{font-size:10px;font-weight:700;}
.pcc-badge{font-size:8px;}
.fase-desc{padding:5px 10px;background:#f9f6f3;font-size:9px;color:#555;border-bottom:1px solid #eee;font-style:italic;}
.bloque-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:0;}
.bloque{padding:8px 10px;border-right:1px solid #eee;}
.bloque:last-child{border-right:none;}
.bloque-title{font-size:8px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #eee;padding-bottom:3px;margin-bottom:5px;}
.field{margin-bottom:3px;font-size:8px;line-height:1.4;}
.field span{font-weight:700;color:#555;}
.field-row{display:flex;gap:8px;}
.field-row .field{flex:1;}
.peligro{margin-bottom:2px;font-size:8px;}
.peligro span{font-weight:700;}
.peligro.bio span{color:#c0392b;}
.peligro.qui span{color:#e67e22;}
.peligro.fis span{color:#2980b9;}
.highlight{background:#fff8e1;padding:3px 5px;border-radius:3px;border-left:3px solid #f39c12;}
.obs{background:#f0f7ff;padding:3px 5px;border-radius:3px;}
.footer{margin-top:12px;border-top:1px solid #eee;padding-top:6px;display:flex;justify-content:space-between;align-items:center;font-size:7px;color:#aaa;}
.footer img{height:16px;opacity:0.5;}
.summary{background:#f9f6f3;border-radius:6px;padding:8px 12px;margin-bottom:12px;display:flex;gap:16px;font-size:8px;}
.summary-item{text-align:center;}
.summary-item .val{font-size:14px;font-weight:700;color:#c0392b;}
.summary-item .lbl{color:#888;text-transform:uppercase;font-size:7px;}
@media print{.fase-card{page-break-inside:avoid;}}
</style>
</head>
<body>

<div class="header">
  <div class="header-left">
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
      <?php if($adminLogo): ?>
        <img src="<?=xe($adminLogo)?>" style="height:36px;object-fit:contain;" onerror="this.style.display='none'">
      <?php else: ?>
        <img src="<?=$logoCookinup?>" style="height:28px;object-fit:contain;" onerror="this.style.display='none'">
      <?php endif; ?>
      <?php if($restaurantLogo): ?>
        <img src="<?=xe($restaurantLogo)?>" style="height:36px;object-fit:contain;" onerror="this.style.display='none'">
      <?php endif; ?>
    </div>
    <p style="margin-top:3px;font-weight:700;"><?=xe($adminCompany)?></p>
    <?php if($restaurantName): ?><p style="font-size:8px;color:#888;"><?=xe($restaurantName)?></p><?php endif; ?>
  </div>
  <div class="header-right">
    <h1>Ficha Tecnica de Seguridad Alimentaria y APPCC</h1>
    <h2><?=$nombreReceta?></h2>
    <p>Fecha: <?=$fechaHoy?> &nbsp;|&nbsp; <?=count($fases)?> fases analizadas</p>
  </div>
</div>

<div class="summary">
  <div class="summary-item"><div class="val"><?=count($fases)?></div><div class="lbl">Fases</div></div>
  <div class="summary-item"><div class="val"><?=count(array_filter($fases,fn($f)=>$f['es_pcc']))?></div><div class="lbl">PCC</div></div>
  <div class="summary-item"><div class="val"><?=xe($entity['family_name']??$entity['partida_name']??'-')?></div><div class="lbl">Familia/Partida</div></div>
  <div class="summary-item"><div class="val"><?=$fechaHoy?></div><div class="lbl">Generado</div></div>
</div>

<?php if($allergenHtml): ?>
<div style="background:#f9f6f3;border-radius:6px;padding:10px 14px;margin-bottom:12px;border:1px solid #e8ddd4;">
  <p style="font-size:9px;font-weight:700;color:#1a1a1a;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">Alergenos de declaracion obligatoria</p>
  <?=$allergenHtml?>
</div>
<?php endif; ?>

<?=$fasesHtml?>

<div class="footer">
  <span>SYMBIO by CookinUp &nbsp;|&nbsp; Ficha APPCC: <?=$nombreReceta?> &nbsp;|&nbsp; <?=$fechaHoy?></span>
  <div style="display:flex;align-items:center;gap:8px;">
    <img src="<?=$logoCookinup?>" style="height:16px;opacity:0.6;" onerror="this.style.display='none'">
    <img src="<?=$logoSymbio?>" style="height:16px;opacity:0.5;" onerror="this.style.display='none'">
  </div>
</div>

</body>
</html>
