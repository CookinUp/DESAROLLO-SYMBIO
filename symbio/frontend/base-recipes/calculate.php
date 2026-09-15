<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de receta requerido',400);$clientId=(int)$user['clientId'];
$recipe=Database::get('SELECT * FROM base_recipes WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);if(!$recipe)Response::notFound('Receta no encontrada');
$ingredients=Database::all("SELECT bri.*,COALESCE(p.name,br2.name) as ingredient_name,COALESCE(p.real_unit_cost,br2.net_cost_per_unit) as unit_cost,COALESCE(p.unit,br2.net_unit) as ingredient_unit,CASE WHEN p.family_id IN (38,39,40,41) THEN 1 ELSE 0 END as is_nonfood FROM base_recipe_ingredients bri LEFT JOIN products p ON bri.product_id=p.id LEFT JOIN base_recipes br2 ON bri.sub_recipe_id=br2.id WHERE bri.base_recipe_id=? ORDER BY bri.sort_order",[$id]);

$totalCost=0;
$totalNetQty=0; // Suma de cantidades netas de ingredientes

foreach($ingredients as &$ing){
    $qty=(float)($ing['quantity']??0);
    $waste=(float)($ing['waste_percent']??0);
    $unitCost=(float)($ing['unit_cost']??0);
    // Cantidad bruta necesaria (antes de merma)
    $grossQty=$waste>0?$qty/(1-$waste/100):$qty;
    // Cantidad neta que aporta el ingrediente (después de merma)
    $netQty=$qty*(1-$waste/100);
    $lineCost=round($grossQty*$unitCost,4);
    $ing['gross_quantity']=round($grossQty,4);
    $ing['net_quantity']=round($netQty,4);
    $ing['line_cost']=$lineCost;
    $totalCost+=$lineCost;
    // NF items: suman al coste pero NO a la cantidad neta
    if(empty($ing['is_nonfood'])){
        $totalNetQty+=$netQty;
    }
    // Actualizar coste en la línea
    Database::run('UPDATE base_recipe_ingredients SET unit_price=?,cost=? WHERE id=?',[$unitCost,$lineCost,$ing['id']]);
}

// Aplicar merma ponderada de la receta sobre la cantidad neta total
$recipeWaste=(float)($recipe['waste_percent']??$recipe['weighted_waste']??0);
$finalNetQty=$recipeWaste>0?$totalNetQty*(1-$recipeWaste/100):$totalNetQty;

// Coste por unidad = coste total / cantidad neta final
$costPerUnit=$finalNetQty>0?round($totalCost/$finalNetQty,4):0;

// Coste por ración
$portions=max(1,(int)($recipe['portions']??1));
$costPerPortion=$portions>0?round($totalCost/$portions,4):0;

// Actualizar receta
Database::run("UPDATE base_recipes SET total_cost=?,cost_per_portion=?,net_cost_per_unit=?,net_quantity=?,weighted_waste=?,waste_percent=?,updated_at=NOW() WHERE id=?",[$totalCost,$costPerPortion,$costPerUnit,round($finalNetQty,4),$recipeWaste,$recipeWaste,$id]);

Response::success([
    'totalCost'=>round($totalCost,4),
    'costPerPortion'=>$costPerPortion,
    'costPerUnit'=>$costPerUnit,
    'totalNetQty'=>round($totalNetQty,4),
    'finalNetQty'=>round($finalNetQty,4),
    'recipeWaste'=>$recipeWaste,
    'portions'=>$portions,
    'ingredients'=>$ingredients
]);
