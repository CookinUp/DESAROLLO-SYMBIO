<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
Auth::requireModule($user,'products');
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de producto requerido',400);$clientId=(int)$user['clientId'];

function numVal($v): ?float { return (isset($v) && $v !== '' && $v !== null) ? (float)$v : null; }
function intVal2($v): ?int { return (isset($v) && $v !== '' && $v !== null) ? (int)$v : null; }

if($method==='GET'){
    $product=Database::get("SELECT p.*,pf.name as family_name,s.name as supplier_name,s.logo_url as supplier_logo,ct.name as conservation_name,ct.icon as conservation_icon,ct.temp_min,ct.temp_max FROM products p LEFT JOIN product_families pf ON p.family_id=pf.id LEFT JOIN suppliers s ON p.supplier_id=s.id LEFT JOIN conservation_types ct ON p.conservation_code=ct.code WHERE p.id=? AND p.client_id=? AND p.is_active=1",[$id,$clientId]);
    if(!$product)Response::notFound('Producto no encontrado');
    $allergens=Database::all("SELECT pa.id,pa.allergen_id,a.name as allergen_name,a.icon_file,a.is_official,pa.contains,pa.traces,pa.may_contain FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=? ORDER BY a.sort_order",[$id]);
    Response::success(['product'=>$product,'allergens'=>$allergens]);
}
if($method==='PUT'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $product=Database::get('SELECT * FROM products WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$product)Response::notFound('Producto no encontrado');
    $body=getBody();
    $familyId=intVal2($body['familyId']??$product['family_id']);
    $supplierId=intVal2($body['supplierId']??$product['supplier_id']);
    $conservationCode=!empty($body['conservationCode'])?sanitize($body['conservationCode']):($product['conservation_code']??'NESP');
    $unit=sanitize($body['unit']??$product['unit']??'');
    $formatQuantity=numVal($body['formatQuantity']??$product['format_quantity']);
    $formatUnit=sanitize($body['formatUnit']??$product['format_unit']??'');
    $purchaseCost=numVal($body['purchaseCost']??$product['purchase_cost']);
    $wastePercent=numVal($body['wastePercent']??$product['waste_percent'])??0;
    $unitCost=numVal($body['unitCost']??$product['unit_cost']);
    $netWeight=numVal($body['netWeight']??$product['net_weight']);
    $realUnitCost=numVal($body['realUnitCost']??$product['real_unit_cost']);
    $vatRate=numVal($body['vatRate']??$product['vat_rate'])??10;
    $priceWithVat=numVal($body['priceWithVat']??$product['price_with_vat']);
    $isVegan=isset($body['isVegan'])?(int)$body['isVegan']:$product['is_vegan'];
    $isSemiProcessed=isset($body['isSemiProcessed'])?(int)$body['isSemiProcessed']:$product['is_semi_processed'];
    $notes=sanitize($body['notes']??$product['notes']??'');
    $name=sanitize($body['name']??$product['name']??'');
    
    Database::run(
        "UPDATE products SET family_id=?,supplier_id=?,name=?,conservation_code=?,unit=?,format_quantity=?,format_unit=?,purchase_cost=?,waste_percent=?,unit_cost=?,net_weight=?,real_unit_cost=?,vat_rate=?,price_with_vat=?,is_vegan=?,is_semi_processed=?,notes=?,updated_at=NOW() WHERE id=?",
        [$familyId,$supplierId,$name,$conservationCode,$unit,$formatQuantity,$formatUnit,$purchaseCost,$wastePercent,$unitCost,$netWeight,$realUnitCost,$vatRate,$priceWithVat,$isVegan,$isSemiProcessed,$notes,$id]
    );
    if(isset($body['allergens'])&&is_array($body['allergens'])){
        Database::run('DELETE FROM product_allergens WHERE product_id=?',[$id]);
        foreach($body['allergens'] as $alg){
            if(!empty($alg['allergenId']))Database::run(
                "INSERT IGNORE INTO product_allergens (product_id,allergen_id,contains,traces,may_contain) VALUES (?,?,?,?,?)",
                [$id,$alg['allergenId'],$alg['contains']?1:0,$alg['traces']?1:0,$alg['mayContain']?1:0]
            );
        }
    }
    logActivity($user['id'],$clientId,'update_product','product',$id);
    Response::success([],'Producto actualizado correctamente');
}
if($method==='DELETE'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $product=Database::get('SELECT * FROM products WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$product)Response::notFound('Producto no encontrado');
    Database::run('UPDATE products SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
    logActivity($user['id'],$clientId,'delete_product','product',$id);
    Response::success([],'Producto eliminado correctamente');
}
Response::error('Metodo no permitido',405);
