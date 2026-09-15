<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$families=Database::all('SELECT id,name FROM base_recipe_families ORDER BY name',[]);
$partidas=Database::all('SELECT id,name FROM partidas ORDER BY name',[]);
$allergens=Database::all('SELECT id,name,icon_file FROM allergens ORDER BY sort_order',[]);
// Productos: globales (sin semi) + propios del cliente, con family_legacy_id para detectar non-food
if($isSA){
    $products=Database::all('SELECT p.id,p.name,p.unit,p.real_unit_cost,p.is_semi_processed,p.family_id,pf.legacy_id as family_legacy_id FROM products p LEFT JOIN product_families pf ON p.family_id=pf.id WHERE p.is_active=1 ORDER BY p.name',[]);
    $sub_recipes=Database::all('SELECT id,name,net_unit,net_cost_per_unit FROM base_recipes WHERE is_active=1 ORDER BY name',[]);
}else{
    $products=Database::all('SELECT p.id,p.name,p.unit,p.format_unit,p.real_unit_cost,p.is_semi_processed,p.family_id,pf.legacy_id as family_legacy_id FROM products p LEFT JOIN product_families pf ON p.family_id=pf.id WHERE p.client_id=? AND p.is_active=1 ORDER BY p.name',[$clientId]);
    $sub_recipes=Database::all('SELECT id,name,net_unit,net_cost_per_unit FROM base_recipes WHERE client_id=? AND is_active=1 ORDER BY name',[$clientId]);
}
Response::success(['families'=>$families,'partidas'=>$partidas,'allergens'=>$allergens,'products'=>$products,'sub_recipes'=>$sub_recipes]);
