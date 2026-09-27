<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);$isSA=$user['role']==='superadmin';
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);
$mode=getParam('mode','full_escandallo');

$carta=$isSA?Database::get("SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.postal_code as restaurant_postal,r.phone as restaurant_phone,r.website as restaurant_website,bc.name as business_client_name,bc.logo_url as business_client_logo FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id LEFT JOIN business_clients bc ON c.business_client_id=bc.id WHERE c.id=? AND c.is_active=1",[$cartaId]):Database::get("SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.postal_code as restaurant_postal,r.phone as restaurant_phone,r.website as restaurant_website,bc.name as business_client_name,bc.logo_url as business_client_logo FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id LEFT JOIN business_clients bc ON c.business_client_id=bc.id WHERE c.id=? AND c.client_id=? AND c.is_active=1",[$cartaId,$clientId]);
if(!$carta)Response::notFound('Carta no encontrada');

$fichas=Database::all("SELECT cf.*,ft.name as ficha_name,ft.partida_id,ft.portions,ft.total_cost,ft.cost_per_portion,ft.pvp,ft.pvp_with_vat,ft.ratio_cost_income,ft.is_vegan,ft.photo_url,ft.composition,ft.elaboration,ft.vajilla,ft.temp_service,ft.notes,p.name as partida_name FROM carta_fichas cf JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id LEFT JOIN partidas p ON ft.partida_id=p.id WHERE cf.carta_id=? AND cf.is_active=1 ORDER BY p.name,ft.name",[$cartaId]);

$showCostes=in_array($mode,['full_escandallo','full_bases']);
$showBases=in_array($mode,['full_bases','simple_bases']);
$modeLabels=['full_escandallo'=>'Recetario con Escandallo','simple_escandallo'=>'Recetario sin Escandallo','full_bases'=>'Recetas Base con Escandallo','simple_bases'=>'Recetas Base sin Escandallo'];
$modeLabel=$modeLabels[$mode]??'Recetario';

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$restaurantLogo=$carta['restaurant_logo']??'';
$clientLogo=$carta['business_client_logo']??'';
$baseAlergUrl='https://symbio.cookinup.es/assets/alergenos/';

// Helper alérgenos
function buildAllergenHtml(array $pids, string $baseUrl): string {
    if(empty($pids)) return '<span style="color:#27ae60;font-size:9px;">&#10003; Sin alérgenos oficiales</span>';
    $seen=[];
    foreach(array_unique($pids) as $pid){
        if(!$pid)continue;
        $pas=Database::all("SELECT pa.allergen_id,pa.contains,pa.traces,pa.may_contain,a.name as allergen_name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$pid]);
        foreach($pas as $pa){
            $aid=$pa['allergen_id'];
            if(!isset($seen[$aid])){$seen[$aid]=['name'=>$pa['allergen_name'],'icon'=>$pa['icon_file']??'','contains'=>0,'traces'=>0,'may_contain'=>0];}
            if($pa['contains'])$seen[$aid]['contains']=1;
            elseif($pa['traces']&&!$seen[$aid]['contains'])$seen[$aid]['traces']=1;
            elseif($pa['may_contain']&&!$seen[$aid]['contains']&&!$seen[$aid]['traces'])$seen[$aid]['may_contain']=1;
        }
    }
    if(empty($seen))return '<span style="color:#27ae60;font-size:9px;">&#10003; Sin alérgenos oficiales</span>';
    $html='<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">';
    foreach($seen as $a){
        $color=$a['contains']?'#c0392b':($a['traces']?'#e67e22':'#f39c12');
        $icon=$a['icon']?'<img src="'.$baseUrl.$a['icon'].'" style="width:14px;height:14px;object-fit:contain;vertical-align:middle;" alt=""> ':'';
        $html.='<div style="display:flex;align-items:center;gap:2px;background:#f9f9f9;border:1px solid #eee;border-radius:4px;padding:2px 5px;font-size:8px;">'.$icon.'<span style="color:'.$color.';">'.htmlspecialchars($a['name']).'</span></div>';
    }
    $html.='</div>';
    return $html;
}

// Calcular páginas
$pageNum=2;
$fichaPages=[];
$byPartida=[];
foreach($fichas as $f){
    $partida=$f['partida_name']??'Sin partida';
    $byPartida[$partida][]=$f;
}
foreach($byPartida as $partida=>$items){
    foreach($items as $item){
        $pageNum++;
        $fichaPages[$item['ficha_id']]=$pageNum;
    }
}

// Subrecetas únicas
$subrecetasUnicas=[];
$subrecetasSeenIds=[];
foreach($fichas as $f){
    $bases=Database::all("SELECT fbr.*,br.name as recipe_name,br.net_unit,br.net_cost_per_unit,br.elaboration,br.description,br.net_quantity,br.waste_percent FROM ficha_base_recipes fbr LEFT JOIN base_recipes br ON fbr.base_recipe_id=br.id WHERE fbr.ficha_id=? ORDER BY fbr.sort_order",[$f['ficha_id']]);
    foreach($bases as $br){
        if(!empty($br['base_recipe_id'])&&!isset($subrecetasSeenIds[$br['base_recipe_id']])){
            $subrecetasSeenIds[$br['base_recipe_id']]=true;
            $subrecetasUnicas[]=$br;
        }
    }
}
$subrecetaPages=[];
foreach($subrecetasUnicas as $br){
    $pageNum++;
    $subrecetaPages[$br['base_recipe_id']]=$pageNum;
}

header('Content-Type: text/html; charset=UTF-8');
echo '<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>'.htmlspecialchars($carta['name']).' &mdash; '.$modeLabel.'</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:\'Josefin Sans\',Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;}
.page{padding:20px;page-break-after:always;min-height:257mm;display:flex;flex-direction:column;}
.page:last-child{page-break-after:auto;}
.cover{display:flex;flex-direction:column;align-items:center;justify-content:center;flex:1;text-align:center;}
.cover-logos{display:flex;align-items:center;justify-content:center;gap:30px;margin-bottom:30px;}
.cover-logos img{max-height:60px;object-fit:contain;}
.cover-title{font-size:26px;font-weight:700;color:#1a1a1a;margin-bottom:8px;}
.cover-season{font-size:15px;color:#888;margin-bottom:20px;}
.cover-restaurant{font-size:12px;color:#555;line-height:2;}
.section-title{font-size:11px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.8px;border-bottom:2px solid #c0392b;padding-bottom:4px;margin:0 0 10px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:4px 6px;text-align:left;font-size:9px;text-transform:uppercase;}
td{padding:3px 6px;border-bottom:1px solid #f0f0f0;}
.partida-row td{background:#f5f0eb;font-weight:700;color:#c0392b;padding:5px 6px;}
.idx-num{width:25px;text-align:center;color:#888;}
.idx-pg{width:40px;text-align:right;color:#888;}
.tr{text-align:right;}
.recipe-header{border-bottom:2px solid #c0392b;padding-bottom:8px;margin-bottom:12px;}
.recipe-title{font-size:16px;font-weight:700;color:#1a1a1a;}
.recipe-meta{font-size:9px;color:#888;margin-top:3px;}
.recipe-pvp{font-size:13px;font-weight:700;color:#c0392b;margin-top:4px;}
.two-col{display:grid;grid-template-columns:1fr 1.5fr;gap:12px;margin:10px 0;}
.col-box{background:#f9f9f9;border-radius:4px;padding:8px;}
.col-title{font-size:9px;font-weight:700;color:#c0392b;text-transform:uppercase;margin-bottom:4px;}
.elab-text{font-size:9px;line-height:1.7;white-space:pre-wrap;}
.sub-title{font-size:13px;font-weight:700;color:#c0392b;border-bottom:1px solid #eee;padding-bottom:4px;margin-bottom:8px;}
.sub-meta{font-size:9px;color:#888;margin-bottom:6px;}
.alerg-box{background:#fff9f0;border:1px solid #f0d9b5;border-radius:4px;padding:6px;margin-top:8px;}
.footer{margin-top:auto;padding-top:8px;border-top:1px solid #eee;font-size:9px;color:#aaa;display:flex;justify-content:space-between;align-items:center;}
@media print{@page{margin:1cm;size:A4;}body{padding:0;}.page{padding:0;min-height:auto;}}
</style></head><body>';

// PORTADA
echo '<div class="page"><div class="cover">
<div class="cover-logos">
'.($clientLogo?'<img src="'.htmlspecialchars($clientLogo).'" onerror="this.style.display=\'none\'">':'').'
'.($restaurantLogo?'<img src="'.htmlspecialchars($restaurantLogo).'" onerror="this.style.display=\'none\'">':'').'
</div>
<div class="cover-title">'.htmlspecialchars($carta['name']).'</div>
<div class="cover-season">'.htmlspecialchars($carta['season']??'').' '.($carta['year']??'').'</div>
<div class="cover-restaurant">
'.($carta['restaurant_name']?'<strong>'.htmlspecialchars($carta['restaurant_name']).'</strong><br>':'').'
'.($carta['restaurant_address']?htmlspecialchars($carta['restaurant_address']).'<br>':'').'
'.(($carta['restaurant_postal']||$carta['restaurant_city'])?htmlspecialchars(($carta['restaurant_postal']??'').' '.($carta['restaurant_city']??'')).'<br>':'').'
'.($carta['restaurant_phone']?htmlspecialchars($carta['restaurant_phone']).'<br>':'').'
'.($carta['restaurant_website']?htmlspecialchars($carta['restaurant_website']):'').'
</div>
<div style="margin-top:30px;font-size:10px;color:#aaa;">'.$modeLabel.' &nbsp;|&nbsp; '.date('d/m/Y').'</div>
<div style="margin-top:20px;text-align:center;"><img src="'.$logoSymbio.'" style="height:16px;opacity:0.5;" onerror="this.style.display=\'none\'"><br><span style="font-size:9px;color:#bbb;">Powered by SYMBIO</span></div>
</div>
</div>';

// ÍNDICE
echo '<div class="page"><div class="section-title">Índice</div>
<table><thead><tr><th class="idx-num">#</th><th>Plato</th>'.($showCostes?'<th style="width:80px;text-align:right">PVP</th>':'').'<th class="idx-pg">P&aacute;g.</th></tr></thead><tbody>';
$num=1;
foreach($byPartida as $partida=>$items){
    $cols=2+($showCostes?1:0)+1;
    echo '<tr class="partida-row"><td colspan="'.$cols.'"><strong>'.htmlspecialchars($partida).'</strong></td></tr>';
    foreach($items as $item){
        $pvp=$showCostes&&$item['pvp']>0?number_format((float)$item['pvp'],2,',','.').' &euro;':'';
        $pg=$fichaPages[$item['ficha_id']]??'&mdash;';
        echo '<tr><td class="idx-num">'.$num.'</td><td>'.htmlspecialchars($item['ficha_name']).'</td>'.($showCostes?'<td class="tr">'.$pvp.'</td>':'').'<td class="idx-pg">'.$pg.'</td></tr>';
        $num++;
    }
}
if(!empty($subrecetasUnicas)){
    $cols=2+($showCostes?1:0)+1;
    echo '<tr class="partida-row"><td colspan="'.$cols.'"><strong>SUBRECETAS BASE</strong></td></tr>';
    foreach($subrecetasUnicas as $br){
        $pg=$subrecetaPages[$br['base_recipe_id']]??'&mdash;';
        echo '<tr><td class="idx-num">&mdash;</td><td>'.htmlspecialchars($br['recipe_name']??'').'</td>'.($showCostes?'<td></td>':'').'<td class="idx-pg">'.$pg.'</td></tr>';
    }
}
echo '</tbody></table>
<div class="footer"><img src="'.$logoSymbio.'" style="height:18px;" onerror="this.style.display=\'none\'"><span>'.htmlspecialchars($carta['name']).'</span><span>P&aacute;g. 2</span></div>
</div>';

// FICHAS
$num=1;
foreach($byPartida as $partida=>$items){
    foreach($items as $item){
        $fichaId=$item['ficha_id'];
        $pg=$fichaPages[$fichaId]??'&mdash;';
        
        // Escandallo
        $ingRows='';$totalCost=0;
        $ings=Database::all("SELECT fi.*,COALESCE(p.name,br.name) as ingredient_name,COALESCE(p.unit,br.net_unit) as ingredient_unit,COALESCE(p.real_unit_cost,br.net_cost_per_unit) as unit_cost FROM ficha_ingredients fi LEFT JOIN products p ON fi.product_id=p.id LEFT JOIN base_recipes br ON fi.sub_recipe_id=br.id WHERE fi.ficha_id=? ORDER BY fi.sort_order",[$fichaId]);
        foreach($ings as $ing){
            $qty=(float)($ing['quantity']??0);$waste=(float)($ing['waste_percent']??0);$uc=(float)($ing['unit_cost']??0);
            $gross=$waste>0?$qty/(1-$waste/100):$qty;$cost=round($gross*$uc,2);$totalCost+=$cost;
            $ingRows.='<tr><td>'.htmlspecialchars($ing['ingredient_name']??'').'</td><td style="text-align:center">'.number_format($qty,3,',','.').'</td><td style="text-align:center">'.htmlspecialchars($ing['ingredient_unit']??'').'</td>';
            if($showCostes)$ingRows.='<td style="text-align:right">'.($uc>0?number_format($uc,2,',','.').' &euro;':'&mdash;').'</td><td style="text-align:right;font-weight:600">'.($cost>0?number_format($cost,2,',','.').' &euro;':'&mdash;').'</td>';
            $ingRows.='</tr>';
        }
        if($showCostes&&$ingRows)$ingRows.='<tr style="background:#f5f0eb;font-weight:700"><td colspan="4" style="text-align:right;padding-right:8px">TOTAL</td><td style="text-align:right;color:#c0392b">'.number_format($totalCost,2,',','.').' &euro;</td></tr>';
        
        // Subrecetas
        $bases=Database::all("SELECT fbr.*,br.name as recipe_name FROM ficha_base_recipes fbr LEFT JOIN base_recipes br ON fbr.base_recipe_id=br.id WHERE fbr.ficha_id=? ORDER BY fbr.sort_order",[$fichaId]);
        $basesHtml='';
        foreach($bases as $br){
            $brPg=$subrecetaPages[$br['base_recipe_id']]??'&mdash;';
            $basesHtml.='<li>'.htmlspecialchars($br['recipe_name']??'').' <span style="color:#888;font-size:9px;">(ver p&aacute;g. '.$brPg.')</span></li>';
        }
        
        // Alérgenos de la ficha (directos + subrecetas)
        $fichaProductIds=array_column(Database::all("SELECT DISTINCT fi.product_id FROM ficha_ingredients fi WHERE fi.ficha_id=? AND fi.product_id IS NOT NULL",[$fichaId]),'product_id');
        foreach($bases as $brSub){
            if(!empty($brSub['base_recipe_id'])){
                $subPids=array_column(Database::all("SELECT DISTINCT bri.product_id FROM base_recipe_ingredients bri WHERE bri.base_recipe_id=? AND bri.product_id IS NOT NULL",[$brSub['base_recipe_id']]),'product_id');
                $fichaProductIds=array_merge($fichaProductIds,$subPids);
            }
        }
        $allergenHtml=buildAllergenHtml(array_unique($fichaProductIds),$baseAlergUrl);
        
        $vegan=$item['is_vegan']?'<span style="color:#27ae60;font-size:9px;margin-left:6px;">&#127807; VEGANO</span>':'';
        
        echo '<div class="page">
<div class="recipe-header">
<div style="display:flex;justify-content:space-between;align-items:flex-start;">
<div>
<div class="recipe-title">'.$num.'. '.htmlspecialchars($item['ficha_name']).$vegan.'</div>
<div class="recipe-meta">'.($item['partida_name']?'<strong>Partida:</strong> '.htmlspecialchars($item['partida_name']).' &nbsp;|&nbsp; ':'').'<strong>Personas:</strong> '.$item['portions'].($item['vajilla']?' &nbsp;|&nbsp; <strong>Vajilla:</strong> '.htmlspecialchars($item['vajilla']):'').($item['temp_service']?' &nbsp;|&nbsp; <strong>T&ordf;:</strong> '.htmlspecialchars($item['temp_service']):'').'</div>
'.($item['pvp']>0?'<div class="recipe-pvp">'.($showCostes?'Coste/pers: '.number_format((float)$item['cost_per_portion'],2,',','.').' &euro; &nbsp;|&nbsp; Ratio: '.$item['ratio_cost_income'].'% &nbsp;|&nbsp; ':'').'PVP: '.number_format((float)$item['pvp'],2,',','.').' &euro; &nbsp;|&nbsp; PVP+IVA: '.number_format((float)$item['pvp_with_vat'],2,',','.').' &euro;</div>':'').'
</div>
'.($item['photo_url']?'<img src="'.htmlspecialchars($item['photo_url']).'" style="max-height:200px;max-width:220px;object-fit:cover;border-radius:6px;border:1px solid #eee;" onerror="this.style.display=\'none\'">':'').'
</div>
</div>';
        
        if($item['composition']||$item['elaboration']){
            echo '<div class="two-col">'.($item['composition']?'<div class="col-box"><div class="col-title">Composici&oacute;n</div><div class="elab-text">'.htmlspecialchars($item['composition']).'</div></div>':'<div></div>').($item['elaboration']?'<div class="col-box"><div class="col-title">Elaboraci&oacute;n</div><div class="elab-text">'.htmlspecialchars($item['elaboration']).'</div></div>':'<div></div>').'</div>';
        }
        
        if($ingRows){
            echo '<div style="margin-top:10px"><div class="col-title">Escandallo</div><table><thead><tr><th>Ingrediente</th><th style="width:65px;text-align:center">Cantidad</th><th style="width:40px;text-align:center">Ud.</th>'.($showCostes?'<th style="width:70px;text-align:right">Coste/ud</th><th style="width:70px;text-align:right">Coste</th>':'').'</tr></thead><tbody>'.$ingRows.'</tbody></table></div>';
        }
        
        if($basesHtml)echo '<div style="margin-top:8px"><div class="col-title">Subrecetas Base</div><ul style="list-style:none;padding:0;font-size:9px;line-height:1.8;">'.$basesHtml.'</ul></div>';
        
        echo '<div class="alerg-box"><div class="col-title">Al&eacute;rgenos</div>'.$allergenHtml.'</div>';
        
        if($item['notes'])echo '<div style="margin-top:8px;background:#fffbf0;border-left:3px solid #f39c12;padding:6px 10px;border-radius:0 4px 4px 0;font-size:9px;">'.htmlspecialchars($item['notes']).'</div>';
        
        echo '<div class="footer"><img src="'.$logoSymbio.'" style="height:18px;" onerror="this.style.display=\'none\'"><span>'.htmlspecialchars($carta['name']).'</span><span>P&aacute;g. '.$pg.'</span></div>
</div>';
        $num++;
    }
}

// SUBRECETAS BASE
foreach($subrecetasUnicas as $br){
    if(empty($br['base_recipe_id']))continue;
    $pg=$subrecetaPages[$br['base_recipe_id']]??'&mdash;';
    
    $brIngs=Database::all("SELECT bri.*,COALESCE(p.name,br2.name) as ingredient_name,COALESCE(p.unit,br2.net_unit) as ingredient_unit,COALESCE(p.real_unit_cost,br2.net_cost_per_unit) as unit_cost FROM base_recipe_ingredients bri LEFT JOIN products p ON bri.product_id=p.id LEFT JOIN base_recipes br2 ON bri.sub_recipe_id=br2.id WHERE bri.base_recipe_id=? ORDER BY bri.sort_order",[$br['base_recipe_id']]);
    $brIngRows='';$brTotal=0;
    foreach($brIngs as $bi){
        $qty=(float)($bi['quantity']??0);$waste=(float)($bi['waste_percent']??0);$uc=(float)($bi['unit_cost']??0);
        $gross=$waste>0?$qty/(1-$waste/100):$qty;$cost=round($gross*$uc,2);$brTotal+=$cost;
        $brIngRows.='<tr><td>'.htmlspecialchars($bi['ingredient_name']??'').'</td><td style="text-align:center">'.number_format($qty,3,',','.').'</td><td style="text-align:center">'.htmlspecialchars($bi['ingredient_unit']??'').'</td>';
        if($showCostes)$brIngRows.='<td style="text-align:right">'.($uc>0?number_format($uc,2,',','.').' &euro;':'&mdash;').'</td><td style="text-align:right;font-weight:600">'.($cost>0?number_format($cost,2,',','.').' &euro;':'&mdash;').'</td>';
        $brIngRows.='</tr>';
    }
    if($showCostes&&$brIngRows)$brIngRows.='<tr style="background:#f5f0eb;font-weight:700"><td colspan="4" style="text-align:right;padding-right:8px">TOTAL</td><td style="text-align:right;color:#c0392b">'.number_format($brTotal,2,',','.').' &euro;</td></tr>';
    
    $elaboracion=htmlspecialchars($br['elaboration']??$br['description']??'');
    $netQty=(float)($br['net_quantity']??0);$netUnit=htmlspecialchars($br['net_unit']??'');
    
    // Alérgenos subreceta
    $subPids=array_column(Database::all("SELECT DISTINCT bri.product_id FROM base_recipe_ingredients bri WHERE bri.base_recipe_id=? AND bri.product_id IS NOT NULL",[$br['base_recipe_id']]),'product_id');
    $subAllergenHtml=buildAllergenHtml(array_unique($subPids),$baseAlergUrl);
    
    echo '<div class="page">
<div class="recipe-header">
<div class="sub-title">SUBRECETA BASE: '.htmlspecialchars($br['recipe_name']??'').'</div>
'.($netQty>0?'<div class="sub-meta">Cantidad neta obtenida: <strong>'.number_format($netQty,3,',','.').' '.$netUnit.'</strong></div>':'').'
</div>';
    
    if($brIngRows||$elaboracion){
        echo '<div class="two-col">'.($brIngRows?'<div class="col-box"><div class="col-title">Escandallo</div><table><thead><tr><th>Ingrediente</th><th style="width:60px;text-align:center">Cantidad</th><th style="width:35px;text-align:center">Ud.</th>'.($showCostes?'<th style="width:65px;text-align:right">Coste/ud</th><th style="width:65px;text-align:right">Coste</th>':'').'</tr></thead><tbody>'.$brIngRows.'</tbody></table></div>':'<div></div>').($elaboracion?'<div class="col-box"><div class="col-title">Elaboraci&oacute;n</div><div class="elab-text">'.$elaboracion.'</div></div>':'<div></div>').'</div>';
    }
    
    echo '<div class="alerg-box"><div class="col-title">Al&eacute;rgenos</div>'.$subAllergenHtml.'</div>';
    
    echo '<div class="footer"><img src="'.$logoSymbio.'" style="height:18px;" onerror="this.style.display=\'none\'"><span>'.htmlspecialchars($carta['name']).' &mdash; Subrecetas Base</span><span>P&aacute;g. '.$pg.'</span></div>
</div>';
}

echo '</body></html>';
