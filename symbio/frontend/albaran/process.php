<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::requireAdmin();Auth::requireActiveLicense($user);Auth::blockIfReadOnly();
$clientId=(int)$user['clientId'];

$body=getBody();
$items=$body['items']??[];
if(empty($items))Response::error('No hay items para procesar',400);

$results=['created'=>0,'updated'=>0,'skipped'=>0,'errors'=>[]];

Database::beginTransaction();
try{
    foreach($items as $item){
        $action=$item['action']??'skip';
        if($action==='skip'){$results['skipped']++;continue;}

        $desc=sanitize($item['description']??'');
        $qty=(float)($item['quantity']??0);
        $unit=sanitize($item['unit']??'');
        $unitPrice=(float)($item['unitPrice']??0);
        $totalPrice=(float)($item['totalPrice']??0);

        if(!$desc){$results['skipped']++;continue;}

        if($action==='update'&&!empty($item['productId'])){
            // Actualizar precio del producto existente
            $productId=(int)$item['productId'];
            $prod=Database::get('SELECT * FROM products WHERE id=? AND (client_id=? OR client_id IS NULL)',[$productId,$clientId]);
            if(!$prod){$results['errors'][]="Producto ID $productId no encontrado";continue;}

            // Calcular nuevo coste real/ud
            $formatQty=(float)($prod['format_quantity']??1);
            $wastePercent=(float)($prod['waste_percent']??0);
            $newPurchaseCost=$unitPrice>0?$unitPrice:$totalPrice;
            $newUnitCost=$formatQty>0?round($newPurchaseCost/$formatQty,4):$newPurchaseCost;
            $netQty=$wastePercent>0?$formatQty*(1-$wastePercent/100):$formatQty;
            $newRealUnitCost=$netQty>0?round($newPurchaseCost/$netQty,4):$newUnitCost;

            // Solo actualizar si el precio cambió
            if(abs($newPurchaseCost-(float)$prod['purchase_cost'])>0.001){
                Database::run('UPDATE products SET purchase_cost=?,unit_cost=?,real_unit_cost=?,updated_at=NOW() WHERE id=?',
                    [$newPurchaseCost,$newUnitCost,$newRealUnitCost,$productId]);
                $results['updated']++;
                logActivity($user['id'],$clientId,'albaran_update_product','product',$productId,"Precio actualizado desde albarán: {$newPurchaseCost}€");
            }else{
                $results['skipped']++;
            }

        }elseif($action==='create'){
            // Crear nuevo producto
            $formatQty=$qty>0?$qty:1;
            $newPurchaseCost=$unitPrice>0?$unitPrice:$totalPrice;
            $newUnitCost=$formatQty>0?round($newPurchaseCost/$formatQty,4):$newPurchaseCost;

            Database::run("INSERT INTO products (client_id,name,unit,format_quantity,format_unit,purchase_cost,unit_cost,real_unit_cost,vat_rate,created_by) VALUES (?,?,?,?,?,?,?,?,10,?)",
                [$clientId,$desc,$unit?:$unit,$formatQty,$unit,$newPurchaseCost,$newUnitCost,$newUnitCost,$user['email']]);
            $newId=(int)Database::lastInsertId();
            $results['created']++;
            logActivity($user['id'],$clientId,'albaran_create_product','product',$newId,"Creado desde albarán: $desc");
        }
    }
    Database::commit();
    Response::success($results,'Albarán procesado correctamente');
}catch(Throwable $e){
    Database::rollback();
    Response::error('Error al procesar: '.$e->getMessage(),500);
}
