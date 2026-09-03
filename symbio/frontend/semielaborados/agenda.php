<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);
$restaurantId=(int)getParam('restaurant_id',!empty($user['restaurantId'])?(int)$user['restaurantId']:0);
// Chef y Staff: solo su restaurante
$userRole2=$user['role']??'';
if(in_array($userRole2,['chef','staff'])&&!empty($user['restaurantId']))$restaurantId=(int)$user['restaurantId'];
$cartaId=(int)getParam('carta_id',0);
if(!$restaurantId)Response::error('Restaurante requerido',400);

// Obtener todas las recetas base vinculadas a la carta activa
$recetasBase=[];
if($cartaId){
    $recetasBase=Database::all("SELECT DISTINCT br.id,br.name,br.net_quantity,br.net_unit FROM carta_fichas cf JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id JOIN ficha_base_recipes fbr ON fbr.ficha_id=ft.id JOIN base_recipes br ON fbr.base_recipe_id=br.id WHERE cf.carta_id=? AND cf.is_active=1 AND br.is_active=1 ORDER BY br.name",[$cartaId]);
}else{
    // Sin carta: todas las recetas base del cliente
    $recetasBase=Database::all("SELECT id,name,net_quantity,net_unit FROM base_recipes WHERE client_id=? AND is_active=1 ORDER BY name",[$clientId]);
}

// Para cada receta, obtener el stock actual
$agenda=[];
foreach($recetasBase as $br){
    $stock=Database::get("SELECT SUM(cantidad_disponible) as total,MIN(fecha_caducidad) as proxima_caducidad FROM semielaborados_stock WHERE base_recipe_id=? AND restaurant_id=? AND is_active=1",[$br['id'],$restaurantId]);
    $totalStock=(float)($stock['total']??0);
    $stockMin=Database::get("SELECT MIN(cantidad_minima) as min_stock FROM semielaborados_stock WHERE base_recipe_id=? AND restaurant_id=? AND is_active=1",[$br['id'],$restaurantId]);
    $minStock=(float)($stockMin['min_stock']??0);
    $diasCad=$stock['proxima_caducidad']?((int)((strtotime($stock['proxima_caducidad'])-time())/86400)):null;
    $necesitaProduccion=$minStock>0&&$totalStock<=$minStock;
    $alertaCaducidad=$diasCad!==null&&$diasCad<=5;
    // No mostrar en agenda si no tiene mínimo configurado Y el stock es 0 (residuo)
    if($minStock<=0&&$totalStock<=0)continue;
    $agenda[]=[
        'base_recipe_id'=>$br['id'],
        'nombre'=>$br['name'],
        'net_quantity'=>$br['net_quantity'],
        'net_unit'=>$br['net_unit'],
        'stock_actual'=>$totalStock,
        'stock_minimo'=>$minStock,
        'proxima_caducidad'=>$stock['proxima_caducidad'],
        'dias_caducidad'=>$diasCad,
        'necesita_produccion'=>$necesitaProduccion,
        'alerta_caducidad'=>$alertaCaducidad,
        'prioridad'=>($necesitaProduccion&&$alertaCaducidad)?'critica':($necesitaProduccion?'alta':($alertaCaducidad?'media':'ok')),
    ];
}
// Ordenar por prioridad
usort($agenda,function($a,$b){
    $ord=['critica'=>0,'alta'=>1,'media'=>2,'ok'=>3];
    return ($ord[$a['prioridad']]??3)<=>($ord[$b['prioridad']]??3);
});
Response::success(['agenda'=>$agenda,'total'=>count($agenda)]);
