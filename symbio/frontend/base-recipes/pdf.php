<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de receta requerido',400);
$mode=getParam('mode','full');
$debug=getParam('debug','');
$fechaCreacion=$recipe['fecha_creacion']??null;
$fechaCreacionLabel=$fechaCreacion?date('d/m/Y',strtotime($fechaCreacion)):'';
$fontSize=getParam('fontSize','medium');
$fsSizes=['small'=>'9px','medium'=>'11px','large'=>'13px'];
$fsTitleSizes=['small'=>'15px','medium'=>'20px','large'=>'24px'];
$fsBodyVal=$fsSizes[$fontSize]??'11px';
$fsTitleVal=$fsTitleSizes[$fontSize]??'20px';
if($debug==='allergens'){
    $rawIngs=Database::all("SELECT DISTINCT bri.product_id FROM base_recipe_ingredients bri WHERE bri.base_recipe_id=? AND bri.product_id IS NOT NULL",[$id]);
    $result=['recipe_id'=>$id,'client_id'=>$clientId,'products'=>[]];
    foreach($rawIngs as $ri){
        $pas=Database::all("SELECT pa.allergen_id,pa.contains,pa.traces,pa.may_contain,a.name as allergen_name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$ri['product_id']]);
        $result['products'][]=['product_id'=>$ri['product_id'],'allergen_count'=>count($pas),'allergens'=>$pas];
    }
    // Simular exactamente el proceso del PDF
    $seen=[];
    foreach($rawIngs as $ri){
        $pas=Database::all("SELECT pa.allergen_id,pa.contains,pa.traces,pa.may_contain,a.name as allergen_name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$ri['product_id']]);
        foreach($pas as $pa){
            $aid=$pa['allergen_id'];
            if(!isset($seen[$aid])){$seen[$aid]=['name'=>$pa['allergen_name'],'contains'=>0,'traces'=>0,'may_contain'=>0];}
            if($pa['contains'])$seen[$aid]['contains']=1;
            elseif($pa['traces']&&!$seen[$aid]['contains'])$seen[$aid]['traces']=1;
        }
    }
    $result['allergens_seen']=$seen;
    $result['allergens_count']=count($seen);
    $result['contains']=array_filter($seen,fn($a)=>$a['contains']);
    Response::success($result);
}

$recipe=Database::get("SELECT br.*,brf.name as family_name,p.name as partida_name FROM base_recipes br LEFT JOIN base_recipe_families brf ON br.family_id=brf.id LEFT JOIN partidas p ON br.partida_id=p.id WHERE br.id=? AND br.client_id=? AND br.is_active=1",[$id,$clientId]);
if(!$recipe)Response::notFound('Receta no encontrada');

// Obtener ingredientes en 2 pasos para evitar duplicados
$rawIngredients=Database::all("SELECT DISTINCT bri.id,bri.product_id,bri.sub_recipe_id,bri.quantity,bri.unit,bri.waste_percent,bri.sort_order FROM base_recipe_ingredients bri WHERE bri.base_recipe_id=? ORDER BY bri.sort_order",[$id]);
$ingredients=[];
foreach($rawIngredients as $bri){
    $name='';$unit_cost=0;$ing_unit=$bri['unit'];
    if($bri['product_id']){
        $p=Database::get('SELECT name,unit,real_unit_cost FROM products WHERE id=?',[$bri['product_id']]);
        if($p){$name=$p['name'];$unit_cost=(float)($p['real_unit_cost']??0);$ing_unit=$ing_unit?:$p['unit'];}
    }elseif($bri['sub_recipe_id']){
        $r=Database::get('SELECT name,net_unit,net_cost_per_unit FROM base_recipes WHERE id=?',[$bri['sub_recipe_id']]);
        if($r){$name=$r['name'];$unit_cost=(float)($r['net_cost_per_unit']??0);$ing_unit=$ing_unit?:$r['net_unit'];}
    }
    $ingredients[]=['id'=>$bri['id'],'product_id'=>$bri['product_id'],'sub_recipe_id'=>$bri['sub_recipe_id'],'quantity'=>$bri['quantity'],'unit'=>$bri['unit'],'waste_percent'=>$bri['waste_percent'],'sort_order'=>$bri['sort_order'],'ingredient_name'=>$name,'ingredient_unit'=>$ing_unit,'unit_cost'=>$unit_cost,'gross_quantity'=>0,'line_cost'=>0,'unit_cost_real'=>$unit_cost];
}

$appcc=Database::all("SELECT * FROM base_recipe_appcc WHERE base_recipe_id=? ORDER BY sort_order",[$id]);

// Calcular costes
$totalCost=0;$totalNetQty=0;
for($i=0;$i<count($ingredients);$i++){
    $qty=(float)($ingredients[$i]['quantity']??0);
    $waste=(float)($ingredients[$i]['waste_percent']??0);
    $unitCost=(float)($ingredients[$i]['unit_cost']??0);
    $grossQty=$waste>0?$qty/(1-$waste/100):$qty;
    $netQty=$qty*(1-$waste/100);
    $lineCost=round($grossQty*$unitCost,4);
    $ingredients[$i]['gross_quantity']=$grossQty;
    $ingredients[$i]['net_quantity']=$netQty;
    $ingredients[$i]['line_cost']=$lineCost;
    $ingredients[$i]['unit_cost_real']=$unitCost;
    $totalCost+=$lineCost;
    $totalNetQty+=$netQty;
}

$recipeWaste=(float)($recipe['waste_percent']??$recipe['weighted_waste']??0);
$finalNetQty=$recipeWaste>0?$totalNetQty*(1-$recipeWaste/100):$totalNetQty;
$portions=max(1,(int)($recipe['portions']??1));
$costPerUnit=$finalNetQty>0?round($totalCost/$finalNetQty,4):0;
$costPerPortion=$portions>0?round($totalCost/$portions,4):0;

// Alérgenos
$allergensSeen=[];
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
for($i=0;$i<count($ingredients);$i++){
    if(!$ingredients[$i]['product_id'])continue;
    $pas=Database::all("SELECT pa.allergen_id,pa.contains,pa.traces,pa.may_contain,a.name as allergen_name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$ingredients[$i]['product_id']]);
    $addAllergens($pas);
}
// Alérgenos de subrecetas anidadas (sub_recipe_id)
for($i=0;$i<count($ingredients);$i++){
    if(!$ingredients[$i]['sub_recipe_id'])continue;
    $subIngs=Database::all("SELECT DISTINCT bri.product_id FROM base_recipe_ingredients bri WHERE bri.base_recipe_id=? AND bri.product_id IS NOT NULL",[$ingredients[$i]['sub_recipe_id']]);
    foreach($subIngs as $sp){
        $pas=Database::all("SELECT pa.allergen_id,pa.contains,pa.traces,pa.may_contain,a.name as allergen_name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$sp['product_id']]);
        $addAllergens($pas);
    }
}

// DEBUG temporal - eliminar después
if($debug==='allergens2'){
    Response::success(['allergensSeen'=>$allergensSeen,'ingredients_count'=>count($ingredients),'ingredients_product_ids'=>array_column($ingredients,'product_id')]);
}
// Logos
$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$logoCookinup='https://symbio.cookinup.es/logo-cookinup.png';
$restaurantLogo='';$clientLogo='';$restaurantName='';$clientName='';
$restaurant=Database::get('SELECT name,logo_url,business_client_id FROM restaurants WHERE client_id=? AND is_active=1 LIMIT 1',[$clientId]);
if($restaurant){
    $restaurantLogo=$restaurant['logo_url']??'';$restaurantName=$restaurant['name'];
    if($restaurant['business_client_id']){
        $bc=Database::get('SELECT name,logo_url FROM business_clients WHERE id=?',[$restaurant['business_client_id']]);
        if($bc){$clientLogo=$bc['logo_url']??'';$clientName=$bc['name'];}
    }
}

header('Content-Type: text/html; charset=UTF-8');

// Filas escandallo
$ingRows='';
for($i=0;$i<count($ingredients);$i++){
    $ing=$ingredients[$i];
    $qty=(float)($ing['quantity']??0);
    $waste=(float)($ing['waste_percent']??0);
    $uc=(float)($ing['unit_cost_real']??0);
    $gross=(float)($ing['gross_quantity']??$qty);
    $cost=(float)($ing['line_cost']??0);
    $ingName=htmlspecialchars($ing['ingredient_name']??'');
    if($mode==='full'){
        $ingRows.="<tr><td>$ingName</td><td style='text-align:center'>".number_format($qty,3,',','.')."</td><td style='text-align:center'>".htmlspecialchars($ing['unit']??'')."</td><td style='text-align:center'>".($waste>0?number_format($waste,1,',','.').'%':'—')."</td><td style='text-align:center'>".number_format($gross,3,',','.')."</td><td style='text-align:right'>".($uc>0?number_format($uc,2,',','.').' €':'—')."</td><td style='text-align:right;font-weight:600'>".($cost>0?number_format($cost,2,',','.').' €':'—')."</td></tr>";
    }else{
        $ingRows.="<tr><td>$ingName</td><td style='text-align:center'>".number_format($qty,3,',','.')."</td><td style='text-align:center'>".htmlspecialchars($ing['unit']??'')."</td><td style='text-align:center'>".($waste>0?number_format($waste,1,',','.').'%':'—')."</td><td style='text-align:center'>".number_format($gross,3,',','.')."</td></tr>";
    }
}
if($mode==='full'){
    $ingRows.="<tr style='background:#f5f0eb;font-weight:700;border-top:2px solid #1a1a1a;'><td colspan='6' style='text-align:right;padding-right:12px;'>TOTAL ESCANDALLO</td><td style='text-align:right;color:#c0392b;font-size:13px;'>".number_format($totalCost,2,',','.')." €</td></tr>";
}

// Filas APPCC
$appccRows='';
foreach($appcc as $i=>$a){
    $critical=$a['is_critical']?"<span style='color:#c0392b;font-weight:bold'>⚠ CRÍTICO</span>":'—';
    $appccRows.="<tr".($a['is_critical']?" style='background:#fff5f5;'":'')."><td style='text-align:center'>".($i+1)."</td><td>".htmlspecialchars($a['ingredient_name']??'')."</td><td>".htmlspecialchars($a['step']??'')."</td><td style='text-align:center'>".($a['temperature']?htmlspecialchars($a['temperature']).'°C':'—')."</td><td style='text-align:center'>".htmlspecialchars($a['time_spec']??'—')."</td><td style='text-align:center'>$critical</td></tr>";
}

// Alérgenos HTML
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

// Logos HTML
$logosHtml='<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;">';
$logosHtml.="<img src='$logoSymbio' style='height:36px;object-fit:contain;' onerror=\"this.style.display='none'\">";
if($restaurantLogo)$logosHtml.="<img src='$restaurantLogo' style='height:36px;object-fit:contain;' onerror=\"this.style.display='none'\">";
if($clientLogo)$logosHtml.="<img src='$clientLogo' style='height:36px;object-fit:contain;' onerror=\"this.style.display='none'\">";
$logosHtml.='</div>';

$netUnit=htmlspecialchars($recipe['net_unit']??'ud');
$modeLabel=$mode==='full'?'Ficha Técnica Completa':'Ficha Técnica (sin costes)';
$tableHeaders=$mode==='full'
    ?"<th>Ingrediente</th><th style='text-align:center;width:70px'>Cantidad</th><th style='text-align:center;width:40px'>Ud.</th><th style='text-align:center;width:50px'>Merma</th><th style='text-align:center;width:70px'>Cant. Bruta</th><th style='text-align:right;width:80px'>Coste/Ud.</th><th style='text-align:right;width:80px'>Coste</th>"
    :"<th>Ingrediente</th><th style='text-align:center;width:70px'>Cantidad</th><th style='text-align:center;width:40px'>Ud.</th><th style='text-align:center;width:50px'>Merma</th><th style='text-align:center;width:70px'>Cant. Bruta</th>";

$totalesHtml='';
if($mode==='full'){
    $totalesHtml="<div class='totals'><div class='total-item'><div class='total-label'>Coste Total</div><div class='total-value'>".number_format($totalCost,2,',','.')." €</div></div><div class='total-item'><div class='total-label'>Cantidad Neta</div><div class='total-value'>".number_format($finalNetQty,3,',','.')." $netUnit</div></div><div class='total-item'><div class='total-label'>Coste/$netUnit</div><div class='total-value'>".number_format($costPerUnit,2,',','.')." €</div></div></div>";
}

// Sección 2 columnas: ingredientes | elaboración
$elaboracionText=$recipe['elaboration']??$recipe['description']??'';
$ingredientesRedactado=$recipe['ingredients_text']??'';
$ingListHtml='';
if($ingredientesRedactado){
    $lines=array_filter(explode("\n",$ingredientesRedactado));
    foreach($lines as $line){$ingListHtml.="<li>".htmlspecialchars(ltrim($line,'• '))."</li>";}
}else{
    for($i=0;$i<count($ingredients);$i++){
        if($ingredients[$i]['ingredient_name'])$ingListHtml.="<li>".htmlspecialchars($ingredients[$i]['ingredient_name'])."</li>";
    }
}
$twoColSection='';
if($ingListHtml||$elaboracionText){
    $ingCol=$ingListHtml?"<div class='section-title'>Ingredientes</div><ul>$ingListHtml</ul>":'';
    $elaCol=$elaboracionText?"<div class='section-title'>Elaboración</div><div class='elaboration-text'>".htmlspecialchars($elaboracionText)."</div>":'';
    if($ingCol&&$elaCol){
        $twoColSection="<div class='two-col'><div class='col-box'>$ingCol</div><div class='col-box'>$elaCol</div></div>";
    }elseif($ingCol){
        $twoColSection="<div class='section'><div class='col-box'>$ingCol</div></div>";
    }elseif($elaCol){
        $twoColSection="<div class='section'><div class='col-box'>$elaCol</div></div>";
    }
}
// Descripción y notas adicionales
$descriptionText=$recipe['description']??'';
$notesText=$recipe['notes']??'';
$extraInfoHtml='';
if($descriptionText){$extraInfoHtml.="<div class='section'><div class='section-title'>Descripción</div><div class='elaboration-text'>".htmlspecialchars($descriptionText)."</div></div>";}
if($notesText){$extraInfoHtml.="<div class='section'><div class='section-title'>Notas</div><div style='background:#fffbf0;border-left:3px solid #f39c12;padding:10px 14px;border-radius:0 8px 8px 0;font-size:10px;line-height:1.7;color:#333;white-space:pre-wrap;'>".htmlspecialchars($notesText)."</div></div>";}

ob_start();
echo "<!DOCTYPE html><html><head><meta charset='UTF-8'>
<title>".htmlspecialchars($recipe['name'])."</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');

*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Josefin Sans',Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:20px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:14px;margin-bottom:18px;}
.recipe-title{font-size:20px;font-weight:700;color:#1a1a1a;margin-bottom:3px;}
.recipe-meta{color:#666;font-size:10px;margin-top:3px;}
.mode-badge{display:inline-block;background:".($mode==='full'?'#c0392b':'#27ae60').";color:#fff;font-size:9px;font-weight:700;padding:2px 8px;border-radius:4px;text-transform:uppercase;margin-top:4px;}
.section{margin-bottom:18px;}
.section-title{font-size:11px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.8px;border-bottom:1px solid #eee;padding-bottom:4px;margin-bottom:8px;}
.two-col{display:grid;grid-template-columns:1fr 1.6fr;gap:16px;margin-bottom:18px;}
.col-box{background:#f9f9f9;border-radius:8px;padding:12px;}
.col-box ul{list-style:none;padding:0;}
.col-box ul li{padding:3px 0;border-bottom:1px solid #eee;font-size:10px;color:#333;}
.col-box ul li:last-child{border-bottom:none;}
.elaboration-text{line-height:1.75;font-size:10px;color:#333;white-space:pre-wrap;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:5px 7px;text-align:left;font-size:9px;text-transform:uppercase;}
td{padding:4px 7px;border-bottom:1px solid #f0f0f0;}
tr:nth-child(even) td{background:#fafafa;}
.totals{background:#f5f0eb;border-radius:8px;padding:12px;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px;border:1px solid #e8ddd4;}
.total-item{text-align:center;}
.total-label{font-size:9px;color:#666;text-transform:uppercase;margin-bottom:3px;}
.total-value{font-size:14px;font-weight:700;color:#c0392b;}
.allergen-box{background:#fff9f0;border:1px solid #f0d9b5;border-radius:8px;padding:10px;font-size:10px;}
.footer{margin-top:24px;border-top:2px solid #c0392b;padding-top:10px;display:flex;justify-content:space-between;align-items:center;color:#999;font-size:9px;}
@media print{body{padding:8px;}@page{margin:1.2cm;size:A4;}}
</style></head><body>
<div class='header'>
  <div>
    <div class='recipe-title'>".htmlspecialchars($recipe['name'])."</div>
    <div class='recipe-meta'>".($recipe['family_name']?"<strong>Familia:</strong> ".htmlspecialchars($recipe['family_name']):'').($recipe['partida_name']?" &nbsp;·&nbsp; <strong>Partida:</strong> ".htmlspecialchars($recipe['partida_name']):'')." &nbsp;·&nbsp; <strong>Fecha:</strong> ".date('d/m/Y')."</div>
    ".($restaurantName?"<div class='recipe-meta'><strong>Restaurante:</strong> ".htmlspecialchars($restaurantName).($clientName?" &nbsp;·&nbsp; <strong>Cliente:</strong> ".htmlspecialchars($clientName):'')."</div>":'')."
    <div><span class='mode-badge'>$modeLabel</span></div>
  </div>
  $logosHtml
</div>
$twoColSection
$extraInfoHtml
<div class='section'>
  <div class='section-title'>Escandallo</div>
  <table><thead><tr>$tableHeaders</tr></thead><tbody>$ingRows</tbody></table>
  $totalesHtml
</div>
<div class='section'>
  <div class='section-title'>Alérgenos</div>
  <div class='allergen-box'>$allergenHtml</div>
</div>
<div class='footer'>
  <div><img src='$logoCookinup' style='height:24px;object-fit:contain;opacity:0.7;' onerror=\"this.style.display='none'\"></div>
  <div>SYMBIO by CookinUp &nbsp;·&nbsp; ".htmlspecialchars($recipe['name'])." &nbsp;·&nbsp; ".date('d/m/Y H:i')."</div>
  <div>".($mode==='full'?"<strong>Coste total: ".number_format($totalCost,2,',','.')." €</strong>":"Ficha sin información económica")."</div>
</div>
<script>window.onload=()=>window.print();</script>
</body></html>";
$html = ob_get_clean();
// Inyectar CSS global con Josefin Sans y tamaño de fuente dinámico
$cssOverride = "<style>
@import url('https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap');
* { font-family: 'Josefin Sans', Arial, sans-serif !important; }
body, td, th, p, div, span, li { font-size: {$fsBodyVal} !important; }
.recipe-title { font-size: {$fsTitleVal} !important; }
</style>";
$html = str_replace('</head>', $cssOverride . '</head>', $html);
echo $html;
exit;
