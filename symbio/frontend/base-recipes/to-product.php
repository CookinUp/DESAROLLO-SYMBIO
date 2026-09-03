<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::requireAdmin();Auth::requireActiveLicense($user);Auth::blockIfReadOnly();
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de receta requerido',400);$clientId=(int)$user['clientId'];
$recipe=Database::get('SELECT * FROM base_recipes WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);if(!$recipe)Response::notFound('Receta no encontrada');
if($recipe['is_converted_to_product']||$recipe['is_product'])Response::error('Esta receta ya fue convertida a ingrediente',409);
$body=getBody();$unit=sanitize($body['unit']??$recipe['net_unit']??'kg');$familyId=!empty($body['familyId'])?(int)$body['familyId']:null;
$costPerUnit=(float)($recipe['net_cost_per_unit']??0);
if($costPerUnit<=0){
    $netQty=(float)($recipe['net_quantity']??0);
    $costPerUnit=$netQty>0?round((float)($recipe['total_cost']??0)/$netQty,4):0;
}
// Crear producto semielaborado
Database::run("INSERT INTO products (client_id,family_id,name,unit,real_unit_cost,unit_cost,purchase_cost,is_semi_processed,notes,created_by) VALUES (?,?,?,?,?,?,?,1,?,?)",[$clientId,$familyId,$recipe['name'],$unit,$costPerUnit,$costPerUnit,$costPerUnit,'Generado desde receta base: '.$recipe['name'],$user['email']]);
$productId=(int)Database::lastInsertId();

// Copiar alérgenos desde los ingredientes de la receta
$allergensSeen=[];
$ingredients=Database::all('SELECT product_id FROM base_recipe_ingredients WHERE base_recipe_id=? AND product_id IS NOT NULL',[$id]);
foreach($ingredients as $ing){
    $productAllergens=Database::all('SELECT allergen_id,contains,traces,may_contain FROM product_allergens WHERE product_id=?',[$ing['product_id']]);
    foreach($productAllergens as $pa){
        $aid=$pa['allergen_id'];
        if(!isset($allergensSeen[$aid])){
            $allergensSeen[$aid]=['contains'=>0,'traces'=>0,'may_contain'=>0];
        }
        // Tomar el nivel más alto de alérgeno
        if($pa['contains'])$allergensSeen[$aid]['contains']=1;
        elseif($pa['traces']&&!$allergensSeen[$aid]['contains'])$allergensSeen[$aid]['traces']=1;
        elseif($pa['may_contain']&&!$allergensSeen[$aid]['contains']&&!$allergensSeen[$aid]['traces'])$allergensSeen[$aid]['may_contain']=1;
    }
}
foreach($allergensSeen as $allergenId=>$levels){
    Database::run("INSERT IGNORE INTO product_allergens (product_id,allergen_id,contains,traces,may_contain) VALUES (?,?,?,?,?)",[$productId,$allergenId,$levels['contains'],$levels['traces'],$levels['may_contain']]);
}

Database::run('UPDATE base_recipes SET is_converted_to_product=1,is_product=1,product_id=?,updated_at=NOW() WHERE id=?',[$productId,$id]);
logActivity($user['id'],$clientId,'recipe_to_product','base_recipe',$id);
$allergenCount=count($allergensSeen);
Response::success(['productId'=>$productId,'allergensCopied'=>$allergenCount],"Receta convertida a ingrediente correctamente. Se copiaron $allergenCount alérgenos.");
