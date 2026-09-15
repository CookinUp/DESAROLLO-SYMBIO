<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Solo POST',405);
$user=Auth::authenticate();
if(!in_array($user['role'],['admin','superadmin']))Response::forbidden('Solo admin');

$isSA = $user['role'] === 'superadmin';
$clientId = (int)($user['clientId'] ?? 0);

// SuperAdmin recalcula todos los clientes, admin solo el suyo
if($isSA){
    $recipes = Database::all('SELECT id, client_id FROM base_recipes WHERE is_active=1 ORDER BY client_id, id', []);
} else {
    $recipes = Database::all('SELECT id, client_id FROM base_recipes WHERE client_id=? AND is_active=1 ORDER BY id', [$clientId]);
}

$updated=0; $errors=0; $clients_updated=[];

foreach($recipes as $rec){
    $id=(int)$rec['id'];
    try{
        $recipe=Database::get('SELECT * FROM base_recipes WHERE id=?',[$id]);
        $ingredients=Database::all("SELECT bri.*,COALESCE(p.real_unit_cost,br2.net_cost_per_unit,0) as unit_cost,CASE WHEN p.family_id IN (38,39,40,41) THEN 1 ELSE 0 END as is_nonfood FROM base_recipe_ingredients bri LEFT JOIN products p ON bri.product_id=p.id LEFT JOIN base_recipes br2 ON bri.sub_recipe_id=br2.id WHERE bri.base_recipe_id=? ORDER BY bri.sort_order",[$id]);

        $totalCost=0; $totalNetQty=0;
        foreach($ingredients as &$ing){
            $qty=(float)($ing['quantity']??0);
            $waste=(float)($ing['waste_percent']??0);
            $unitCost=(float)($ing['unit_cost']??0);
            $grossQty=$waste>0?$qty/(1-$waste/100):$qty;
            $netQty=$qty*(1-$waste/100);
            $lineCost=round($grossQty*$unitCost,4);
            $totalCost+=$lineCost;
            if(empty($ing['is_nonfood'])){
                $totalNetQty+=$netQty;
            }
            Database::run('UPDATE base_recipe_ingredients SET unit_price=?,cost=? WHERE id=?',[$unitCost,$lineCost,$ing['id']]);
        }

        $recipeWaste=(float)($recipe['waste_percent']??$recipe['weighted_waste']??0);
        $finalNetQty=$recipeWaste>0?$totalNetQty*(1-$recipeWaste/100):$totalNetQty;
        $costPerUnit=$finalNetQty>0?round($totalCost/$finalNetQty,4):0;
        $portions=max(1,(int)($recipe['portions']??1));
        $costPerPortion=$portions>0?round($totalCost/$portions,4):0;

        Database::run("UPDATE base_recipes SET total_cost=?,cost_per_portion=?,net_cost_per_unit=?,net_quantity=?,weighted_waste=?,waste_percent=?,updated_at=NOW() WHERE id=?",
            [$totalCost,$costPerPortion,$costPerUnit,round($finalNetQty,4),$recipeWaste,$recipeWaste,$id]);
        $updated++;
        $clients_updated[$rec['client_id']] = ($clients_updated[$rec['client_id']] ?? 0) + 1;
    }catch(Exception $e){$errors++;}
}

Response::success([
    'updated' => $updated,
    'errors' => $errors,
    'total' => count($recipes),
    'clients' => $clients_updated,
    'scope' => $isSA ? 'todos los clientes' : "client_id=$clientId"
], "$updated recetas recalculadas");
