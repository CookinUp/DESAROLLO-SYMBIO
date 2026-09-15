<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::requireAdmin();Auth::requireActiveLicense($user);Auth::blockIfReadOnly();
$clientId=(int)$user['clientId'];if(!$clientId)Response::error('Error: cliente no identificado',400);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de producto requerido',400);
$product=Database::get('SELECT * FROM products WHERE id=? AND client_id IS NULL AND is_active=1',[$id]);if(!$product)Response::notFound('Producto global no encontrado');
$existing=Database::get('SELECT id FROM products WHERE name=? AND client_id=?',[$product['name'],$clientId]);if($existing)Response::error('Ya tienes este producto en tu lista (id: '.$existing['id'].')',409);
$supplierId=$product['supplier_id'];if($supplierId){$supplierExists=Database::get('SELECT id FROM suppliers WHERE id=? AND (client_id IS NULL OR client_id=?)',[$supplierId,$clientId]);if(!$supplierExists)$supplierId=null;}
Database::run("INSERT INTO products (client_id,family_id,supplier_id,name,conservation_code,unit,format_quantity,format_unit,purchase_cost,waste_percent,unit_cost,net_weight,real_unit_cost,vat_rate,price_with_vat,is_vegan,is_semi_processed,notes,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",[$clientId,$product['family_id'],$supplierId,$product['name'],$product['conservation_code'],$product['unit'],$product['format_quantity'],$product['format_unit'],null,0,null,null,null,$product['vat_rate'],null,$product['is_vegan'],0,($product['notes']?$product['notes'].' ':'').'(Copiado de catálogo global)',$user['email']]);
$newId=(int)Database::lastInsertId();
$allergens=Database::all('SELECT * FROM product_allergens WHERE product_id=?',[$id]);foreach($allergens as $a){Database::run("INSERT IGNORE INTO product_allergens (product_id,allergen_id,contains,traces,may_contain) VALUES (?,?,?,?,?)",[$newId,$a['allergen_id'],$a['contains'],$a['traces'],$a['may_contain']]);}
logActivity($user['id'],$clientId,'clone_product','product',$newId,"Clonado desde global id=$id");
Response::success(['id'=>$newId],'Producto copiado a tu lista correctamente. Ya puedes editarlo con tus precios.');
