<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::requireAdmin();Auth::requireActiveLicense($user);Auth::blockIfReadOnly();
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de ficha requerido',400);
$clientId=(int)$user['clientId'];
$recipe=Database::get('SELECT * FROM fichas_tecnicas WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
if(!$recipe)Response::notFound('Ficha no encontrada');
Database::beginTransaction();
try{
    $newName='COPIA - '.$recipe['name'];
    Database::run("INSERT INTO fichas_tecnicas (client_id,restaurant_id,partida_id,name,name_en,season,year,portions,composition,elaboration,vajilla,temp_service,ratio_cost_income,non_food_cost,complexity_points,is_vegan,no_official_allergens,notes,vat_rate,created_by) SELECT client_id,restaurant_id,partida_id,?,name_en,season,year,portions,composition,elaboration,vajilla,temp_service,ratio_cost_income,non_food_cost,complexity_points,is_vegan,no_official_allergens,notes,vat_rate,? FROM fichas_tecnicas WHERE id=?",[$newName,$user['email'],$id]);
    $newId=(int)Database::lastInsertId();
    Database::run("INSERT INTO ficha_ingredients (ficha_id,product_id,sub_recipe_id,quantity,unit,unit_cost,line_cost,waste_percent,sort_order) SELECT ?,product_id,sub_recipe_id,quantity,unit,unit_cost,line_cost,waste_percent,sort_order FROM ficha_ingredients WHERE ficha_id=?",[$newId,$id]);
    Database::run("INSERT INTO ficha_base_recipes (ficha_id,base_recipe_id,sort_order) SELECT ?,base_recipe_id,sort_order FROM ficha_base_recipes WHERE ficha_id=?",[$newId,$id]);
    Database::run("INSERT INTO ficha_mise_en_place (ficha_id,elaboration,conservation,observations,sort_order) SELECT ?,elaboration,conservation,observations,sort_order FROM ficha_mise_en_place WHERE ficha_id=?",[$newId,$id]);
    Database::run("INSERT INTO ficha_appcc (ficha_id,elaboration_name,step,temperature,table_color,is_critical,time_spec,corrective_measures,sort_order) SELECT ?,elaboration_name,step,temperature,table_color,is_critical,time_spec,corrective_measures,sort_order FROM ficha_appcc WHERE ficha_id=?",[$newId,$id]);
    Database::commit();
    logActivity($user['id'],$clientId,'duplicate_ficha','ficha_tecnica',$newId);
    Response::success(['id'=>$newId],'Ficha duplicada correctamente',201);
}catch(Throwable $e){Database::rollback();Response::error('Error al duplicar: '.$e->getMessage(),500);}
