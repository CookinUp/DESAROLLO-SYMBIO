<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;

if($method==='GET'){
    $restaurantId=(int)getParam('restaurant_id',$userRestId);
    $ubicacion=getParam('ubicacion','');$search=getParam('search','');
    $alertas=getParam('alertas',''); // solo items con alerta
    // Chef y Staff: forzar su restaurante asignado
    $userRole=$user['role']??'';
    if(in_array($userRole,['chef','staff'])&&$userRestId>0){
        $restaurantId=$userRestId; // no pueden ver otros restaurantes
    }
    // Admin puede ver sin restaurantId (ve todos), chef/staff requieren su restaurante
    if(!$restaurantId&&!$isSA&&!in_array($userRole,['admin']))Response::error('Restaurante requerido',400);
    $where=$isSA?'WHERE ss.is_active=1':'WHERE ss.client_id=? AND ss.is_active=1';
    $params=$isSA?[]:[$clientId];
    if($restaurantId){$where.=' AND ss.restaurant_id=?';$params[]=$restaurantId;}
    if($ubicacion){$where.=' AND ss.ubicacion=?';$params[]=$ubicacion;}
    if($search){$where.=' AND ss.nombre LIKE ?';$params[]="%$search%";}
    if($alertas==='caducidad'){$where.=' AND ss.fecha_caducidad IS NOT NULL AND ss.fecha_caducidad<=DATE_ADD(CURDATE(),INTERVAL 5 DAY)';}
    elseif($alertas==='stock'){$where.=' AND ss.cantidad_minima>0 AND ss.cantidad_disponible<=ss.cantidad_minima';}
    $stock=Database::all("SELECT ss.*,br.name as recipe_name,br.net_unit as recipe_unit,DATEDIFF(ss.fecha_caducidad,CURDATE()) as dias_caducidad FROM semielaborados_stock ss LEFT JOIN base_recipes br ON ss.base_recipe_id=br.id $where ORDER BY ss.fecha_caducidad ASC,ss.nombre ASC",$params);
    // Contar alertas
    $alertCad=(int)(Database::get("SELECT COUNT(*) as cnt FROM semielaborados_stock ss WHERE ss.client_id=? AND ss.restaurant_id=? AND ss.is_active=1 AND ss.fecha_caducidad IS NOT NULL AND ss.fecha_caducidad<=DATE_ADD(CURDATE(),INTERVAL 5 DAY)",[$clientId,$restaurantId])['cnt']??0);
    $alertStock=(int)(Database::get("SELECT COUNT(*) as cnt FROM semielaborados_stock ss WHERE ss.client_id=? AND ss.restaurant_id=? AND ss.is_active=1 AND ss.cantidad_minima>0 AND ss.cantidad_disponible<=ss.cantidad_minima",[$clientId,$restaurantId])['cnt']??0);
    Response::success(['stock'=>$stock,'alertas'=>['caducidad'=>$alertCad,'stock_bajo'=>$alertStock]]);
}
if($method==='POST'){
    Auth::blockIfReadOnly();
    $body=getBody();
    $restaurantId=!empty($body['restaurantId'])?(int)$body['restaurantId']:$userRestId;
    if(!$restaurantId)Response::error('Restaurante requerido',400);
    $recipeId=(int)($body['baseRecipeId']??0);if(!$recipeId)Response::error('Receta base requerida',400);
    $recipe=Database::get('SELECT * FROM base_recipes WHERE id=? AND client_id=? AND is_active=1',[$recipeId,$clientId]);
    if(!$recipe)Response::notFound('Receta base no encontrada');
    $cantidad=(float)($body['cantidad']??0);if($cantidad<=0)Response::error('Cantidad debe ser mayor que 0',400);
    $unidad=sanitize($body['unidad']??$recipe['net_unit']??'kg');
    $cantMin=(float)($body['cantidadMinima']??0);
    $ubicacion=sanitize($body['ubicacion']??'camara');
    $fechaProd=$body['fechaProduccion']??date('Y-m-d');
    $fechaCad=!empty($body['fechaCaducidad'])?$body['fechaCaducidad']:null;
    $lote=sanitize($body['lote']??'');
    $notas=sanitize($body['notas']??'');
    // Verificar si ya existe stock de esta receta en este restaurante/ubicación
    $existing=Database::get('SELECT * FROM semielaborados_stock WHERE base_recipe_id=? AND restaurant_id=? AND ubicacion=? AND is_active=1',[$recipeId,$restaurantId,$ubicacion]);
    if($existing){
        // Sumar al stock existente
        $nuevaCantidad=$existing['cantidad_disponible']+$cantidad;
        $stockId=$existing['id'];
        Database::run('UPDATE semielaborados_stock SET cantidad_disponible=?,fecha_produccion=?,fecha_caducidad=?,lote=?,notas=?,cantidad_minima=?,updated_at=NOW() WHERE id=?',
            [$nuevaCantidad,$fechaProd,$fechaCad,$lote,$notas,$cantMin>0?$cantMin:$existing['cantidad_minima'],$stockId]);
        Database::run("INSERT INTO semielaborados_movimientos (stock_id,tipo,cantidad,cantidad_anterior,cantidad_posterior,motivo,fecha,created_by) VALUES (?,?,?,?,?,?,?,?)",
            [$stockId,'entrada',$cantidad,$existing['cantidad_disponible'],$nuevaCantidad,'Producción: '.sanitize($recipe['name']),$fechaProd,$user['email']]);
        // Gestión de alertas
        $minActual=$cantMin>0?$cantMin:(float)$existing['cantidad_minima'];
        if($nuevaCantidad>$minActual&&$minActual>0){
            Database::run("UPDATE stock_alertas SET leida=1 WHERE stock_id=? AND tipo='stock_bajo' AND leida=0",[$stockId]);
        }elseif($minActual>0&&$nuevaCantidad<=$minActual){
            $existeAlerta=Database::get("SELECT id FROM stock_alertas WHERE stock_id=? AND leida=0 AND tipo='stock_bajo'",[$stockId]);
            if(!$existeAlerta){
                $msg='⚠️ Stock bajo: '.sanitize($recipe['name']).' — '.number_format($nuevaCantidad,3,',','.').' '.$unidad.' (mín: '.number_format($minActual,3,',','.').')';
                Database::run('INSERT INTO stock_alertas (client_id,restaurant_id,stock_id,tipo,mensaje) VALUES (?,?,?,?,?)',[$clientId,$restaurantId,$stockId,'stock_bajo',$msg]);
            }
        }
        Response::success(['id'=>$stockId,'accion'=>'actualizado'],'Stock actualizado correctamente');
    }else{
        Database::run("INSERT INTO semielaborados_stock (client_id,restaurant_id,base_recipe_id,nombre,unidad,cantidad_disponible,cantidad_minima,ubicacion,fecha_produccion,fecha_caducidad,lote,notas,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            [$clientId,$restaurantId,$recipeId,sanitize($recipe['name']),$unidad,$cantidad,$cantMin,$ubicacion,$fechaProd,$fechaCad,$lote,$notas,$user['email']]);
        $stockId=(int)Database::lastInsertId();
        Database::run("INSERT INTO semielaborados_movimientos (stock_id,tipo,cantidad,cantidad_anterior,cantidad_posterior,motivo,fecha,created_by) VALUES (?,?,?,?,?,?,?,?)",
            [$stockId,'entrada',$cantidad,0,$cantidad,'Producción inicial: '.sanitize($recipe['name']),$fechaProd,$user['email']]);
        if($cantMin>0&&$cantidad<=$cantMin){
            $msg='⚠️ Stock bajo: '.sanitize($recipe['name']).' — '.number_format($cantidad,3,',','.').' '.$unidad.' (mín: '.number_format($cantMin,3,',','.').')';
            Database::run('INSERT INTO stock_alertas (client_id,restaurant_id,stock_id,tipo,mensaje) VALUES (?,?,?,?,?)',[$clientId,$restaurantId,$stockId,'stock_bajo',$msg]);
        }
        Response::success(['id'=>$stockId,'accion'=>'creado'],'Stock registrado correctamente',201);
    }
}
Response::error('Metodo no permitido',405);
