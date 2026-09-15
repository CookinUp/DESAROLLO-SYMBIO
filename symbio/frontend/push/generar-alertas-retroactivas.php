<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);

// Buscar todos los stocks por debajo del mínimo
$stocks=Database::all("SELECT * FROM semielaborados_stock WHERE client_id=? AND is_active=1 AND cantidad_minima>0 AND cantidad_disponible<=cantidad_minima",[$clientId]);
$created=0;
foreach($stocks as $s){
    $existeAlerta=Database::get('SELECT id FROM stock_alertas WHERE stock_id=? AND leida=0 AND tipo=\'stock_bajo\'',[$s['id']]);
    if(!$existeAlerta){
        $mensaje='⚠️ Stock bajo: '.$s['nombre'].' — '.number_format((float)$s['cantidad_disponible'],3,',','.').' '.$s['unidad'].' (mín: '.number_format((float)$s['cantidad_minima'],3,',','.').')';
        Database::run('INSERT INTO stock_alertas (client_id,restaurant_id,stock_id,tipo,mensaje) VALUES (?,?,?,?,?)',
            [$clientId,(int)$s['restaurant_id'],$s['id'],'stock_bajo',$mensaje]);
        $created++;
    }
}

// También alertas de caducidad próxima
$caducando=Database::all("SELECT * FROM semielaborados_stock WHERE client_id=? AND is_active=1 AND fecha_caducidad IS NOT NULL AND fecha_caducidad<=DATE_ADD(CURDATE(),INTERVAL 5 DAY)",[$clientId]);
foreach($caducando as $s){
    $diasCad=(int)((strtotime($s['fecha_caducidad'])-time())/86400);
    $existeCad=Database::get('SELECT id FROM stock_alertas WHERE stock_id=? AND leida=0 AND tipo=\'caducidad_proxima\'',[$s['id']]);
    if(!$existeCad){
        $msgCad='🕐 Caducidad próxima: '.$s['nombre'].' — caduca en '.$diasCad.' días ('.$s['fecha_caducidad'].')';
        Database::run('INSERT INTO stock_alertas (client_id,restaurant_id,stock_id,tipo,mensaje) VALUES (?,?,?,?,?)',
            [$clientId,(int)$s['restaurant_id'],$s['id'],'caducidad_proxima',$msgCad]);
        $created++;
    }
}

Response::success(['created'=>$created,'stocks_bajo_minimo'=>count($stocks),'caducando'=>count($caducando)],"$created alertas generadas");
