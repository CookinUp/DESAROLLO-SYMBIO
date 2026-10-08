<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);$isSA=$user['role']==='superadmin';
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de ficha requerido',400);
$mode=getParam('mode','full'); // full | simple
$fontSize=getParam('fontSize','medium');
$fsSizes=['small'=>'9px','medium'=>'11px','large'=>'13px'];
$fsTitleSizes=['small'=>'15px','medium'=>'18px','large'=>'22px'];
$fsBodyVal=$fsSizes[$fontSize]??'11px';
$fsTitleVal=$fsTitleSizes[$fontSize]??'18px';

$ficha=$isSA
    ?Database::get("SELECT ft.*,p.name as partida_name,r.name as restaurant_name,r.logo_url as restaurant_logo,bc.name as client_name,bc.logo_url as client_logo FROM fichas_tecnicas ft LEFT JOIN partidas p ON ft.partida_id=p.id LEFT JOIN restaurants r ON ft.restaurant_id=r.id LEFT JOIN business_clients bc ON r.business_client_id=bc.id WHERE ft.id=? AND ft.is_active=1",[$id])
    :Database::get("SELECT ft.*,p.name as partida_name,r.name as restaurant_name,r.logo_url as restaurant_logo,bc.name as client_name,bc.logo_url as client_logo FROM fichas_tecnicas ft LEFT JOIN partidas p ON ft.partida_id=p.id LEFT JOIN restaurants r ON ft.restaurant_id=r.id LEFT JOIN business_clients bc ON r.business_client_id=bc.id WHERE ft.id=? AND ft.client_id=? AND ft.is_active=1",[$id,$clientId]);
if(!$ficha)Response::notFound('Ficha no encontrada');

// Ingredientes directos
$rawIngs=Database::all("SELECT DISTINCT fi.id,fi.product_id,fi.sub_recipe_id,fi.quantity,fi.unit,fi.waste_percent,fi.sort_order FROM ficha_ingredients fi WHERE fi.ficha_id=? ORDER BY fi.sort_order",[$id]);
$ingredients=[];
for($i=0;$i<count($rawIngs);$i++){
    $ing=$rawIngs[$i];$name='';$uc=0;$unit=$ing['unit'];
    if($ing['product_id']){$p=Database::get('SELECT name,unit,real_unit_cost FROM products WHERE id=?',[$ing['product_id']]);if($p){$name=$p['name'];$uc=(float)($p['real_unit_cost']??0);$unit=$unit?:$p['unit'];}}
    elseif($ing['sub_recipe_id']){$r=Database::get('SELECT name,net_unit,net_cost_per_unit FROM base_recipes WHERE id=?',[$ing['sub_recipe_id']]);if($r){$name=$r['name'];$uc=(float)($r['net_cost_per_unit']??0);$unit=$unit?:$r['net_unit'];}}
    $ing['ingredient_name']=$name;$ing['ingredient_unit']=$unit;$ing['unit_cost']=$uc;
    $ingredients[]=$ing;
}

// Subrecetas base vinculadas
$baseRecipes=Database::all("SELECT fbr.id,fbr.ficha_id,fbr.base_recipe_id,fbr.sort_order,br.name as recipe_name,br.net_unit,br.net_cost_per_unit,br.elaboration,br.description,br.net_quantity,br.waste_percent,br.ingredients_text FROM ficha_base_recipes fbr LEFT JOIN base_recipes br ON fbr.base_recipe_id=br.id WHERE fbr.ficha_id=? ORDER BY fbr.sort_order",[$id]);

// Mise en place
$miseEnPlace=Database::all("SELECT * FROM ficha_mise_en_place WHERE ficha_id=? ORDER BY sort_order",[$id]);

// APPCC
$appcc=Database::all("SELECT * FROM ficha_appcc WHERE ficha_id=? ORDER BY sort_order",[$id]);

// Calcular costes
$totalCost=0;
for($i=0;$i<count($ingredients);$i++){
    $qty=(float)($ingredients[$i]['quantity']??0);$waste=(float)($ingredients[$i]['waste_percent']??0);$uc=(float)($ingredients[$i]['unit_cost']??0);
    $gross=$waste>0?$qty/(1-$waste/100):$qty;$lineCost=round($gross*$uc,4);
    $ingredients[$i]['gross_quantity']=$gross;$ingredients[$i]['line_cost']=$lineCost;$ingredients[$i]['unit_cost_real']=$uc;
    $totalCost+=$lineCost;
}
$nonFood=(float)($ficha['non_food_cost']??0);$totalCost+=$nonFood;
$portions=max(1,(int)($ficha['portions']??1));
$costPerPortion=round($totalCost/$portions,2);
$ratio=(float)($ficha['ratio_cost_income']??0);
$pvp=$ratio>0?round($costPerPortion/($ratio/100),2):0;
$vatRate=(float)($ficha['vat_rate']??10);
$pvpVat=round($pvp*(1+$vatRate/100),2);
$grossMargin=round($pvp-$costPerPortion,2);

// Alérgenos
$allergensSeen=[];
// Helper para añadir alérgenos al array
$addAllergens=function(array $pas) use(&$allergensSeen){
    foreach($pas as $pa){
        $aid=$pa['allergen_id'];
        if(!isset($allergensSeen[$aid])){$allergensSeen[$aid]=['allergen_name'=>$pa['allergen_name'],'icon_file'=>$pa['icon_file']??'','contains'=>0,'traces'=>0,'may_contain'=>0];}
        if($pa['contains'])$allergensSeen[$aid]['contains']=1;
        elseif($pa['traces']&&!$allergensSeen[$aid]['contains'])$allergensSeen[$aid]['traces']=1;
        elseif($pa['may_contain']&&!$allergensSeen[$aid]['contains']&&!$allergensSeen[$aid]['traces'])$allergensSeen[$aid]['may_contain']=1;
    }
};
// Alérgenos de ingredientes directos
foreach($ingredients as $ing){
    if(!$ing['product_id'])continue;
    $pas=Database::all("SELECT pa.allergen_id,pa.contains,pa.traces,pa.may_contain,a.name as allergen_name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$ing['product_id']]);
    $addAllergens($pas);
}
// Alérgenos de ingredientes de las subrecetas base vinculadas
foreach($baseRecipes as $br){
    if(empty($br['base_recipe_id']))continue;
    $brProds=Database::all("SELECT DISTINCT bri.product_id FROM base_recipe_ingredients bri WHERE bri.base_recipe_id=? AND bri.product_id IS NOT NULL",[$br['base_recipe_id']]);
    foreach($brProds as $bp){
        $pas=Database::all("SELECT pa.allergen_id,pa.contains,pa.traces,pa.may_contain,a.name as allergen_name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$bp['product_id']]);
        $addAllergens($pas);
    }
}

// Logos
$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$logoCookinup='https://symbio.cookinup.es/logo-cookinup.png';
$restaurantLogo=$ficha['restaurant_logo']??'';
$clientLogo=$ficha['client_logo']??'';
$restaurantName=$ficha['restaurant_name']??'';

header('Content-Type: text/html; charset=UTF-8');

// ---- ESCANDALLO ----
$ingRows='';
foreach($ingredients as $ing){
    $qty=(float)($ing['quantity']??0);$waste=(float)($ing['waste_percent']??0);
    $uc=(float)($ing['unit_cost_real']??0);$gross=(float)($ing['gross_quantity']??$qty);$cost=(float)($ing['line_cost']??0);
    if(in_array($mode,['full','full_sub'])){
        $ingRows.="<tr><td>".htmlspecialchars($ing['ingredient_name']??'')."</td><td class='tc'>".number_format($qty,3,',','.')."</td><td class='tc'>".htmlspecialchars($ing['unit']??'')."</td><td class='tc'>".($waste>0?number_format($waste,1,',','.').'%':'—')."</td><td class='tc'>".number_format($gross,3,',','.')."</td><td class='tr'>".($uc>0?number_format($uc,2,',','.').' €':'—')."</td><td class='tr fw'>".($cost>0?number_format($cost,2,',','.').' €':'—')."</td></tr>";
    }else{
        $ingRows.="<tr><td>".htmlspecialchars($ing['ingredient_name']??'')."</td><td class='tc'>".number_format($qty,3,',','.')."</td><td class='tc'>".htmlspecialchars($ing['unit']??'')."</td><td class='tc'>".($waste>0?number_format($waste,1,',','.').'%':'—')."</td><td class='tc'>".number_format($gross,3,',','.')."</td></tr>";
    }
}
if(in_array($mode,['full','full_sub'])&&count($ingredients)>0){
    $ingRows.="<tr class='total-row'><td colspan='6' class='tr pr'>TOTAL INGREDIENTES</td><td class='tr red'>".number_format($totalCost-$nonFood,2,',','.')." €</td></tr>";
    if($nonFood>0)$ingRows.="<tr class='total-row'><td colspan='6' class='tr pr'>+ Non-food items</td><td class='tr red'>".number_format($nonFood,2,',','.')." €</td></tr>";
    $ingRows.="<tr class='total-row grand'><td colspan='6' class='tr pr'>COSTE TOTAL ({$portions} pers.)</td><td class='tr red'>".number_format($totalCost,2,',','.')." €</td></tr>";
}

// ---- MISE EN PLACE ----
$miseRows='';
foreach($miseEnPlace as $m){
    $miseRows.="<tr><td>".htmlspecialchars($m['elaboration']??'')."</td><td>".htmlspecialchars($m['conservation']??'—')."</td><td>".htmlspecialchars($m['observations']??'—')."</td></tr>";
}

// ---- APPCC ----
$appccRows='';
foreach($appcc as $i=>$a){
    $crit=$a['is_critical']?"<span class='red fw'>⚠ CRÍTICO</span>":'—';
    $appccRows.="<tr".($a['is_critical']?" class='crit-row'":'')."><td class='tc'>".($i+1)."</td><td>".htmlspecialchars($a['elaboration_name']??'')."</td><td>".htmlspecialchars($a['step']??'')."</td><td class='tc'>".($a['temperature']?htmlspecialchars($a['temperature']):'—')."</td><td class='tc'>".htmlspecialchars($a['table_color']??'—')."</td><td class='tc'>".htmlspecialchars($a['time_spec']??'—')."</td><td class='tc'>$crit</td></tr>";
}

// ---- ALÉRGENOS ----
$allergenHtml='';
$contains=array_filter($allergensSeen,fn($a)=>$a['contains']);
$traces=array_filter($allergensSeen,fn($a)=>$a['traces']&&!$a['contains']);
$mayContain=array_filter($allergensSeen,fn($a)=>$a['may_contain']&&!$a['contains']&&!$a['traces']);
$baseUrl='https://symbio.cookinup.es/assets/alergenos/';
$mkAllergenIcons=function(array $arr) use($baseUrl): string {
    $html='<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;">';
    foreach(array_values($arr) as $a){
        $icon=htmlspecialchars($a['icon_file']??'');
        $name=htmlspecialchars($a['allergen_name']??'');
        $html.='<div style="display:flex;align-items:center;gap:3px;background:#f9f9f9;border:1px solid #eee;border-radius:6px;padding:3px 6px;">';
        if($icon)$html.='<img src="'.$baseUrl.rawurlencode($icon).'" style="width:18px;height:18px;object-fit:contain;" alt="'.$name.'">';
        $html.='<span style="font-size:9px;color:#333;">'.$name.'</span></div>';
    }
    $html.='</div>';
    return $html;
};
if($contains)$allergenHtml.='<div style="margin-bottom:8px"><strong style="color:#c0392b;font-size:10px;">Contiene:</strong>'.$mkAllergenIcons(array_values($contains)).'</div>';
if($traces)$allergenHtml.='<div style="margin-bottom:8px"><strong style="color:#e67e22;font-size:10px;">Trazas de:</strong>'.$mkAllergenIcons(array_values($traces)).'</div>';
if($mayContain)$allergenHtml.='<div style="margin-bottom:8px"><strong style="color:#f39c12;font-size:10px;">Puede contener:</strong>'.$mkAllergenIcons(array_values($mayContain)).'</div>';
if(!$allergenHtml)$allergenHtml="<p style='color:#27ae60;font-weight:600'>✓ Sin alérgenos de declaración obligatoria</p>";

// ---- SUBRECETAS DETALLADAS (2 columnas: ingredientes | elaboración, sin costes) ----
$subRecipesHtml='';
foreach($baseRecipes as $br){
    if(empty($br['base_recipe_id']))continue;
    $brIngs=Database::all("SELECT bri.quantity,bri.unit,bri.waste_percent,COALESCE(p.name,br2.name) as ingredient_name FROM base_recipe_ingredients bri LEFT JOIN products p ON bri.product_id=p.id LEFT JOIN base_recipes br2 ON bri.sub_recipe_id=br2.id WHERE bri.base_recipe_id=? ORDER BY bri.sort_order",[$br['base_recipe_id']]);
    $ingListHtml='';
    foreach($brIngs as $bi){
        $qty=(float)($bi['quantity']??0);$unit=htmlspecialchars($bi['unit']??'');$name=htmlspecialchars($bi['ingredient_name']??'');
        $ingListHtml.="<li><strong>".number_format($qty,3,',','.')." $unit</strong> $name</li>";
    }
    $elaboracion=htmlspecialchars($br['elaboration']??$br['description']??'');
    $netQty=(float)($br['net_quantity']??0);$netUnit=htmlspecialchars($br['net_unit']??'');
    $subRecipesHtml.="<div class='sub-card'>";
    $subRecipesHtml.="<div class='sub-title'>".htmlspecialchars($br['recipe_name']??'')."</div>";
    if($netQty>0)$subRecipesHtml.="<p class='sub-meta'>Cantidad neta obtenida: <strong>".number_format($netQty,3,',','.')." $netUnit</strong></p>";
    $subRecipesHtml.="<div class='two-col'>";
    $subRecipesHtml.="<div class='col-box'><div class='col-title'>Ingredientes</div><ul>$ingListHtml</ul></div>";
    $subRecipesHtml.="<div class='col-box'><div class='col-title'>Elaboración</div><div class='elab-text'>$elaboracion</div></div>";
    $subRecipesHtml.="</div></div>";
}

// ---- LOGOS ----
$logosHtml='';
if($restaurantLogo||$clientLogo){
    $logosHtml='<div class="logos">';
    if($restaurantLogo)$logosHtml.='<img src="'.$restaurantLogo.'" class="logo" onerror="this.style.display=\'none\'">';
    if($clientLogo)$logosHtml.='<img src="'.$clientLogo.'" class="logo" onerror="this.style.display=\'none\'">';
    $logosHtml.='</div>';
}

// ---- FINANCIERO (solo full) ----
$financialHtml='';
if(in_array($mode,['full','full_sub'])&&$pvp>0){
    $financialHtml="<div class='financials'>
    <div class='fin-item'><div class='fin-label'>Coste/{$portions} pers.</div><div class='fin-val'>".number_format($totalCost,2,',','.')." €</div></div>
    <div class='fin-item'><div class='fin-label'>Coste/persona</div><div class='fin-val'>".number_format($costPerPortion,2,',','.')." €</div></div>
    <div class='fin-item'><div class='fin-label'>Ratio coste</div><div class='fin-val'>{$ratio}%</div></div>
    <div class='fin-item highlight'><div class='fin-label'>PVP (sin IVA)</div><div class='fin-val'>".number_format($pvp,2,',','.')." €</div></div>
    <div class='fin-item highlight2'><div class='fin-label'>PVP + IVA ({$vatRate}%)</div><div class='fin-val'>".number_format($pvpVat,2,',','.')." €</div></div>
    <div class='fin-item'><div class='fin-label'>Margen bruto</div><div class='fin-val green'>".number_format($grossMargin,2,',','.')." €</div></div>
    </div>";
}

// ---- FOTO ----
$photoHtml='';
if($ficha['photo_url'])$photoHtml="<div class='photo-wrap'><img src='".htmlspecialchars($ficha['photo_url'])."' class='dish-photo' onerror=\"this.style.display='none'\"></div>";

$modeLabelMap=['full'=>'Receta con costes','simple'=>'Receta sin costes','full_sub'=>'Receta con costes + subrecetas','simple_sub'=>'Receta sin costes + subrecetas','foto_alergenos'=>'Foto + Alergenos (Sala)'];
$modeLabel=$modeLabelMap[$mode]??'Ficha Tecnica';
$modeBg=in_array($mode,['full','full_sub'])?'#c0392b':'#27ae60';
$fechaCreacion=$ficha['fecha_creacion']??null;
$fechaCreacionLabel=$fechaCreacion?date('d/m/Y',strtotime($fechaCreacion)):'';
$modeBg=$mode==='full'?'#c0392b':'#27ae60';

ob_start();
echo "<!DOCTYPE html><html><head><meta charset='UTF-8'>
<title>".htmlspecialchars($ficha['name'])." — $modeLabel</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:20px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:12px;margin-bottom:16px;}
.dish-name{font-size:18px;font-weight:700;color:#1a1a1a;}
.dish-en{font-size:11px;color:#888;font-style:italic;margin-top:2px;}
.meta{font-size:10px;color:#666;margin-top:4px;}
.mode-badge{display:inline-block;background:{$modeBg};color:#fff;font-size:9px;font-weight:700;padding:2px 8px;border-radius:4px;text-transform:uppercase;margin-top:4px;}
.logos{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}
.logo{height:32px;object-fit:contain;}
.photo-wrap{text-align:center;margin-bottom:16px;}
.dish-photo{max-height:400px;max-width:100%;border-radius:8px;object-fit:cover;}
.section{margin-bottom:16px;}
.section-title{font-size:10px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.8px;border-bottom:1px solid #eee;padding-bottom:3px;margin-bottom:6px;}
.two-col{display:grid;grid-template-columns:1fr 1.5fr;gap:14px;margin-bottom:16px;}
.col-box{background:#f9f9f9;border-radius:6px;padding:10px;}
.col-title{font-size:10px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;}
.col-box ul{list-style:none;padding:0;}
.col-box ul li{padding:2px 0;border-bottom:1px solid #eee;font-size:10px;color:#333;}
.col-box ul li:last-child{border-bottom:none;}
.elab-text{line-height:1.7;font-size:10px;color:#333;white-space:pre-wrap;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:4px 6px;text-align:left;font-size:9px;text-transform:uppercase;}
td{padding:3px 6px;border-bottom:1px solid #f0f0f0;}
tr:nth-child(even) td{background:#fafafa;}
.tc{text-align:center;}.tr{text-align:right;}.pr{padding-right:10px;}.fw{font-weight:600;}
.total-row td{background:#f5f0eb!important;font-weight:600;border-top:1px solid #ddd;}
.total-row.grand td{background:#e8ddd4!important;font-size:11px;}
.red{color:#c0392b;}.green{color:#27ae60;}.crit-row td{background:#fff5f5!important;}
.financials{background:#f5f0eb;border-radius:8px;padding:10px;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:10px;border:1px solid #e8ddd4;}
.fin-item{text-align:center;padding:4px;}
.fin-item.highlight{background:#c0392b;border-radius:6px;color:#fff;}
.fin-item.highlight .fin-label,.fin-item.highlight .fin-val{color:#fff;}
.fin-item.highlight2{background:#1a1a1a;border-radius:6px;color:#fff;}
.fin-item.highlight2 .fin-label,.fin-item.highlight2 .fin-val{color:#fff;}
.fin-label{font-size:9px;color:#888;text-transform:uppercase;letter-spacing:0.3px;}
.fin-val{font-size:13px;font-weight:700;color:#1a1a1a;margin-top:2px;}
/* Subrecetas */
.sub-card{background:#f9f9f9;border:1px solid #e8ddd4;border-radius:8px;padding:12px;margin-bottom:14px;page-break-inside:avoid;}
.sub-title{font-size:12px;font-weight:700;color:#c0392b;margin-bottom:3px;}
.sub-meta{font-size:10px;color:#666;margin-bottom:8px;}
@media print{body{padding:10px;}@page{margin:1cm;}.sub-card{page-break-inside:avoid;}}
</style></head><body>

<div class='header'>
  <div>
    <div class='dish-name'>".htmlspecialchars($ficha['name'])."</div>
    ".($ficha['name_en']?"<div class='dish-en'>".htmlspecialchars($ficha['name_en'])."</div>":'')."
    <div class='meta'>
      ".($ficha['partida_name']?"<strong>Partida:</strong> ".htmlspecialchars($ficha['partida_name'])." &nbsp;|&nbsp; ":'')."
      ".($restaurantName?"<strong>Restaurante:</strong> ".htmlspecialchars($restaurantName)." &nbsp;|&nbsp; ":'')."
      <strong>Personas:</strong> {$portions}
      ".($ficha['season']?" &nbsp;|&nbsp; <strong>Temporada:</strong> ".htmlspecialchars($ficha['season']):'')."
      ".($ficha['temp_service']?" &nbsp;|&nbsp; <strong>Tª servicio:</strong> ".htmlspecialchars($ficha['temp_service']):'')."
      ".($ficha['vajilla']?" &nbsp;|&nbsp; <strong>Vajilla:</strong> ".htmlspecialchars($ficha['vajilla']):'')."
    </div>
    <span class='mode-badge'>$modeLabel</span>
    ".($ficha['is_vegan']?"<span class='mode-badge' style='background:#27ae60;margin-left:4px'>🌱 VEGANO</span>":'')."
  </div>
  $logosHtml
</div>

$photoHtml

".($ficha['composition']||$ficha['elaboration']?"
<div class='two-col'>
  ".($ficha['composition']?"<div class='col-box'><div class='col-title'>Composición</div><div class='elab-text'>".htmlspecialchars($ficha['composition'])."</div></div>":'<div></div>')."
  ".($ficha['elaboration']?"<div class='col-box'><div class='col-title'>Elaboración</div><div class='elab-text'>".htmlspecialchars($ficha['elaboration'])."</div></div>":'<div></div>')."
</div>":'')."

".($ingRows?"<div class='section'><div class='section-title'>Escandallo</div>
<table><thead><tr>
<th>Ingrediente</th><th style='width:65px;text-align:center'>Cantidad</th><th style='width:40px;text-align:center'>Ud.</th><th style='width:50px;text-align:center'>Merma</th><th style='width:65px;text-align:center'>Cant. Bruta</th>
".(in_array($mode,['full','full_sub'])?"<th style='width:75px;text-align:right'>Coste/Ud.</th><th style='width:75px;text-align:right'>Coste</th>":'')."
</tr></thead><tbody>$ingRows</tbody></table>
$financialHtml
</div>":'')."

".($allergenHtml?"<div class='section'><div class='section-title'>Alérgenos</div><div style='background:#fff9f0;border:1px solid #f0d9b5;border-radius:6px;padding:8px;font-size:10px;'>$allergenHtml</div></div>":'')."

".($miseRows?"<div class='section'><div class='section-title'>Mise en Place Diaria</div>
<table><thead><tr><th>Elaboración</th><th>Conservación</th><th>Observaciones</th></tr></thead><tbody>$miseRows</tbody></table></div>":'')."


".($ficha['notes']?"<div class='section'><div class='section-title'>Notas</div><div style='background:#fffbf0;border-left:3px solid #f39c12;padding:10px;border-radius:0 6px 6px 0;font-size:10px;line-height:1.7;white-space:pre-wrap;'>".htmlspecialchars($ficha['notes'])."</div></div>":'')."

".($subRecipesHtml?"<div class='section'><div class='section-title'>Fichas de Subrecetas Base</div>$subRecipesHtml</div>":"");

// Pie del informe con logo Symbio
echo '<div style="margin-top:20px;padding-top:12px;border-top:2px solid #c0392b;display:flex;align-items:center;justify-content:space-between;">';
echo '<img src="'.$logoSymbio.'" style="height:28px;object-fit:contain;" onerror="this.style.display=\'none\'">';
echo '<div style="font-size:9px;color:#aaa;text-align:center;">'.htmlspecialchars($ficha['name']).'&nbsp;|&nbsp;'.$modeLabel.'&nbsp;|&nbsp;'.date('d/m/Y').'</div>';
echo '<div style="width:80px;"></div>';
echo '</div></body></html>';
$html = ob_get_clean();
// Aplicar Josefin Sans y fontSize dinámico
// Inyectar CSS global con Josefin Sans y tamaño de fuente dinámico
$cssOverride = "<style>
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');
* { font-family: 'Josefin Sans', Arial, sans-serif !important; }
body, td, th, p, div, span, li { font-size: {$fsBodyVal} !important; }
.dish-name, .recipe-title { font-size: {$fsTitleVal} !important; }
</style>";
$html = str_replace('</head>', $cssOverride . '</head>', $html);
// Eliminar Mise en Place de todos los modos
$html=preg_replace('/<div class=.section.><div class=.section-title.>Mise en Place.*?<\/table>\s*<\/div>/s','',$html);
// Filtrar subrecetas si el modo no las incluye
if(!in_array($mode,['full_sub','simple_sub'])){
    $html=preg_replace('/<div class=.section.><div class=.section-title.>Fichas de Subrecetas Base<\/div>.*?(?=<div style=.margin-top|<\/body>)/s','',$html);
}
// Modo foto_alergenos: solo nombre, foto y alergenos
if($mode==='foto_alergenos'){
    $html=preg_replace('/<div class=.two-col.>.*?<\/div>\s*<\/div>/s','',$html);
    $html=preg_replace('/<div class=.section.><div class=.section-title.>Escandallo<\/div>.*?<\/table>\s*<\/div>/s','',$html);
    $html=preg_replace('/<div class=.section.><div class=.section-title.>APPCC.*?<\/table>\s*<\/div>/s','',$html);
    $html=preg_replace('/<div class=.financials.>.*?<\/div>\s*<\/div>/s','',$html);
}
if(!in_array($mode,['full_sub','simple_sub'])){
    $html=preg_replace('/<div class=.section.><div class=.section-title.>Fichas de Subrecetas Base<\/div>.*?(?=<div style=.margin-top|<\/body>)/s','',$html);
}
// Modo foto_alergenos: solo nombre, foto y alergenos
if($mode==='foto_alergenos'){
    $html=preg_replace('/<div class=.two-col.>.*?<\/div>\s*<\/div>/s','',$html);
    $html=preg_replace('/<div class=.section.><div class=.section-title.>Escandallo<\/div>.*?<\/table>\s*<\/div>/s','',$html);
    $html=preg_replace('/<div class=.section.><div class=.section-title.>Mise en Place.*?<\/table>\s*<\/div>/s','',$html);
    $html=preg_replace('/<div class=.section.><div class=.section-title.>APPCC.*?<\/table>\s*<\/div>/s','',$html);
    $html=preg_replace('/<div class=.financials.>.*?<\/div>\s*<\/div>/s','',$html);
}
echo $html;
