<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::requireAdmin();Auth::requireActiveLicense($user);Auth::blockIfReadOnly();
$clientId=(int)$user['clientId'];
$body=getBody();
$ids=$body['ids']??[];
if(empty($ids)||!is_array($ids))Response::error('IDs requeridos',400);

$copied=0;$skipped=0;
foreach($ids as $rawId){
    $id=(int)$rawId;if(!$id)continue;
    $product=Database::get('SELECT * FROM products WHERE id=? AND (client_id IS NULL OR client_id=?) AND is_active=1',[$id,$clientId]);
    if(!$product)continue;
    $existing=Database::get('SELECT id FROM products WHERE client_id=? AND name=? AND is_active=1',[$clientId,$product['name']]);
    if($existing){$skipped++;continue;}
    Database::run("INSERT INTO products (client_id,family_id,supplier_id,name,conservation_code,unit,format_quantity,format_unit,purchase_cost,waste_percent,unit_cost,net_weight,real_unit_cost,vat_rate,price_with_vat,is_vegan,is_semi_processed,notes,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [$clientId,$product['family_id'],$product['supplier_id'],$product['name'],$product['conservation_code'],$product['unit'],$product['format_quantity'],$product['format_unit'],$product['purchase_cost'],$product['waste_percent'],$product['unit_cost'],$product['net_weight'],$product['real_unit_cost'],$product['vat_rate'],$product['price_with_vat'],$product['is_vegan'],$product['is_semi_processed'],$product['notes'],$user['email']]);
    $newId=(int)Database::lastInsertId();
    // Copiar alérgenos
    $allergens=Database::all('SELECT * FROM product_allergens WHERE product_id=?',[$id]);
    foreach($allergens as $a){Database::run('INSERT IGNORE INTO product_allergens (product_id,allergen_id,contains,traces,may_contain) VALUES (?,?,?,?,?)',[$newId,$a['allergen_id'],$a['contains'],$a['traces'],$a['may_contain']]);}
    $copied++;
}
$msg="$copied productos copiados".($skipped>0?" · $skipped ya existían":'');
Response::success(['copied'=>$copied,'skipped'=>$skipped],$msg);
