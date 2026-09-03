<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de receta requerido',400);$clientId=(int)$user['clientId'];
$recipe=Database::get('SELECT id FROM base_recipes WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);if(!$recipe)Response::notFound('Receta no encontrada');
// Obtener alérgenos de todos los ingredientes de la receta
$allergensSeen=[];
$ingredients=Database::all('SELECT product_id FROM base_recipe_ingredients WHERE base_recipe_id=? AND product_id IS NOT NULL',[$id]);
foreach($ingredients as $ing){
    $productAllergens=Database::all("SELECT pa.allergen_id,a.name as allergen_name,a.icon_file,pa.contains,pa.traces,pa.may_contain FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$ing['product_id']]);
    foreach($productAllergens as $pa){
        $aid=$pa['allergen_id'];
        if(!isset($allergensSeen[$aid])){$allergensSeen[$aid]=$pa;$allergensSeen[$aid]['contains']=0;$allergensSeen[$aid]['traces']=0;$allergensSeen[$aid]['may_contain']=0;}
        if($pa['contains'])$allergensSeen[$aid]['contains']=1;
        elseif($pa['traces']&&!$allergensSeen[$aid]['contains'])$allergensSeen[$aid]['traces']=1;
        elseif($pa['may_contain']&&!$allergensSeen[$aid]['contains']&&!$allergensSeen[$aid]['traces'])$allergensSeen[$aid]['may_contain']=1;
    }
}
Response::success(['allergens'=>array_values($allergensSeen),'total'=>count($allergensSeen)]);
