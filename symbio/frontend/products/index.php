<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();Auth::requireActiveLicense($user);
Auth::requireModule($user,'products');
$clientId=(int)$user['clientId'];

function numVal($v): ?float { return (isset($v) && $v !== '' && $v !== null) ? (float)$v : null; }
function intVal2($v): ?int { return (isset($v) && $v !== '' && $v !== null) ? (int)$v : null; }

if($method==='GET'){
    $search=getParam('search','');$familyId=getParam('family_id','');$supplierId=getParam('supplier_id','');$consCode=getParam('conservation','');$isVegan=getParam('is_vegan','');$isSemi=getParam('is_semi','');$type=getParam('type','all');$page=max(1,(int)getParam('page',1));$limit=min(200,max(1,(int)getParam('limit',25)));$offset=($page-1)*$limit;

    if($type==='own'){
        $where='WHERE p.client_id=? AND p.is_active=1';$params=[$clientId];
    }elseif($type==='global'){
        $where='WHERE p.client_id IS NULL AND p.is_active=1 AND p.is_semi_processed=0';$params=[];
    }else{
        $where='WHERE p.is_active=1 AND ((p.client_id IS NULL AND p.is_semi_processed=0) OR p.client_id=?)';$params=[$clientId];
    }

    if($search){$where.=' AND p.name LIKE ?';$params[]="%$search%";}
    if($isSemi!==''){$where.=' AND p.is_semi_processed=?';$params[]=(int)$isSemi;}
    if($familyId){$where.=' AND p.family_id=?';$params[]=$familyId;}
    if($supplierId){$where.=' AND p.supplier_id=?';$params[]=$supplierId;}
    if($consCode){$where.=' AND p.conservation_code=?';$params[]=$consCode;}
    if($isVegan!==''){$where.=' AND p.is_vegan=?';$params[]=(int)$isVegan;}

    $products=Database::all("SELECT p.id,p.legacy_id,p.name,p.unit,p.format_quantity,p.format_unit,p.purchase_cost,p.waste_percent,p.unit_cost,p.net_weight,p.real_unit_cost,p.vat_rate,p.price_with_vat,p.is_vegan,p.is_semi_processed,p.conservation_code,p.created_at,p.updated_at,p.client_id,pf.name as family_name,s.name as supplier_name,s.logo_url as supplier_logo,ct.name as conservation_name,ct.icon as conservation_icon,(SELECT COUNT(*) FROM product_allergens pa WHERE pa.product_id=p.id) as allergen_count FROM products p LEFT JOIN product_families pf ON p.family_id=pf.id LEFT JOIN suppliers s ON p.supplier_id=s.id LEFT JOIN conservation_types ct ON p.conservation_code=ct.code $where ORDER BY p.client_id IS NULL ASC, p.name ASC LIMIT $limit OFFSET $offset",$params);
    $total=Database::get("SELECT COUNT(*) as cnt FROM products p $where",$params);
    $stats=Database::get("SELECT COUNT(*) as total,SUM(is_vegan) as veganos,SUM(is_semi_processed) as semielaborados FROM products WHERE client_id=? AND is_active=1",[$clientId]);
    Response::success(['products'=>$products,'total'=>(int)$total['cnt'],'stats'=>$stats,'page'=>$page,'limit'=>$limit]);
}

if($method==='POST'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $body=getBody();
    $name=sanitize($body['name']??'');
    if(!$name)Response::error('El nombre del producto es requerido',400);
    if(!$clientId)Response::error('Error: cliente no identificado',400);
    
    $familyId=intVal2($body['familyId']??null);
    $supplierId=intVal2($body['supplierId']??null);
    $conservationCode=!empty($body['conservationCode'])?sanitize($body['conservationCode']):'NESP';
    $unit=sanitize($body['unit']??'');
    $formatQuantity=numVal($body['formatQuantity']??null);
    $formatUnit=sanitize($body['formatUnit']??'');
    $purchaseCost=numVal($body['purchaseCost']??null);
    $wastePercent=numVal($body['wastePercent']??0)??0;
    $unitCost=numVal($body['unitCost']??null);
    $netWeight=numVal($body['netWeight']??null);
    $realUnitCost=numVal($body['realUnitCost']??null);
    $vatRate=numVal($body['vatRate']??10)??10;
    $priceWithVat=numVal($body['priceWithVat']??null);
    $isVegan=isset($body['isVegan'])?(int)$body['isVegan']:0;
    $isSemiProcessed=isset($body['isSemiProcessed'])?(int)$body['isSemiProcessed']:0;
    $notes=sanitize($body['notes']??'');
    
    Database::run(
        "INSERT INTO products (client_id,family_id,supplier_id,name,conservation_code,unit,format_quantity,format_unit,purchase_cost,waste_percent,unit_cost,net_weight,real_unit_cost,vat_rate,price_with_vat,is_vegan,is_semi_processed,notes,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [$clientId,$familyId,$supplierId,$name,$conservationCode,$unit,$formatQuantity,$formatUnit,$purchaseCost,$wastePercent,$unitCost,$netWeight,$realUnitCost,$vatRate,$priceWithVat,$isVegan,$isSemiProcessed,$notes,$user['email']]
    );
    $newId=(int)Database::lastInsertId();
    if(!empty($body['allergens'])&&is_array($body['allergens'])){
        foreach($body['allergens'] as $alg){
            if(!empty($alg['allergenId']))Database::run(
                "INSERT IGNORE INTO product_allergens (product_id,allergen_id,contains,traces,may_contain) VALUES (?,?,?,?,?)",
                [$newId,$alg['allergenId'],$alg['contains']?1:0,$alg['traces']?1:0,$alg['mayContain']?1:0]
            );
        }
    }
    logActivity($user['id'],$clientId,'create_product','product',$newId);
    Response::success(['id'=>$newId],'Producto creado correctamente',201);
}
Response::error('Metodo no permitido',405);
