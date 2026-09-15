<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);Auth::blockIfReadOnly();
$clientId=(int)($user['clientId']??0);
$body=getBody();
$stockId=(int)($body['stockId']??0);if(!$stockId)Response::error('ID de stock requerido',400);
$cantidad=(float)($body['cantidad']??0);if($cantidad<=0)Response::error('Cantidad debe ser mayor que 0',400);
$stock=Database::get('SELECT * FROM semielaborados_stock WHERE id=? AND client_id=? AND is_active=1',[$stockId,$clientId]);
if(!$stock)Response::notFound('Stock no encontrado');
if((float)$stock['cantidad_disponible']<$cantidad)Response::error('Stock insuficiente. Disponible: '.$stock['cantidad_disponible'].' '.$stock['unidad'],400);
$nuevaCantidad=round((float)$stock['cantidad_disponible']-$cantidad,3);
Database::run('UPDATE semielaborados_stock SET cantidad_disponible=?,updated_at=NOW() WHERE id=?',[$nuevaCantidad,$stockId]);
Database::run("INSERT INTO semielaborados_movimientos (stock_id,operativa_id,tarea_id,tipo,cantidad,cantidad_anterior,cantidad_posterior,motivo,fecha,created_by) VALUES (?,?,?,?,?,?,?,?,?,?)",
    [$stockId,!empty($body['operativaId'])?(int)$body['operativaId']:null,!empty($body['tareaId'])?(int)$body['tareaId']:null,'salida',$cantidad,(float)$stock['cantidad_disponible'],$nuevaCantidad,sanitize($body['motivo']??'Consumo diario'),date('Y-m-d'),$user['email']]);

// Gestión de alertas - con try/catch para no fallar si la tabla no existe
$alertaGenerada=false;
try{
    $minimo=(float)($stock['cantidad_minima']??0);
    if($minimo>0&&$nuevaCantidad<=$minimo){
        $restaurantId=(int)($stock['restaurant_id']??0);
        $existeAlerta=Database::get("SELECT id FROM stock_alertas WHERE stock_id=? AND leida=0 AND tipo='stock_bajo'",[$stockId]);
        if(!$existeAlerta){
            $msg='⚠️ Stock bajo: '.$stock['nombre'].' — '.number_format($nuevaCantidad,3,',','.').' '.$stock['unidad'].' (mín: '.number_format($minimo,3,',','.').')';
            Database::run('INSERT INTO stock_alertas (client_id,restaurant_id,stock_id,tipo,mensaje) VALUES (?,?,?,?,?)',
                [$clientId,$restaurantId,$stockId,'stock_bajo',$msg]);
            $alertaGenerada=true;
        }
    }
}catch(Throwable $e){
    // La tabla stock_alertas puede no existir aún - ignorar el error
}

Response::success(['cantidad_disponible'=>$nuevaCantidad,'alerta_stock'=>$alertaGenerada],'Consumo registrado');
