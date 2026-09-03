<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);
$restaurantId=(int)getParam('restaurant_id',!empty($user['restaurantId'])?(int)$user['restaurantId']:0);

// Obtener todas las recetas base vinculadas a fichas de la carta (sin duplicados)
$bases=Database::all("SELECT DISTINCT br.id,br.name,br.net_quantity,br.net_unit,p.name as partida_name FROM carta_fichas cf JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id JOIN ficha_base_recipes fbr ON fbr.ficha_id=ft.id JOIN base_recipes br ON fbr.base_recipe_id=br.id LEFT JOIN partidas p ON ft.partida_id=p.id WHERE cf.carta_id=? AND cf.is_active=1 AND br.is_active=1 ORDER BY p.name,br.name",[$cartaId]);

// Para cada receta, obtener stock actual en el restaurante
foreach($bases as &$br){
    $stock=Database::get("SELECT SUM(cantidad_disponible) as total,MIN(fecha_caducidad) as proxima_cad FROM semielaborados_stock WHERE base_recipe_id=? AND restaurant_id=? AND is_active=1",[$br['id'],$restaurantId]);
    $br['stock_actual']=(float)($stock['total']??0);
    $br['proxima_caducidad']=$stock['proxima_cad'];
}

// Obtener partidas disponibles
$partidas=Database::all("SELECT DISTINCT p.id,p.name FROM carta_fichas cf JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id JOIN partidas p ON ft.partida_id=p.id WHERE cf.carta_id=? AND cf.is_active=1 ORDER BY p.name",[$cartaId]);

Response::success(['producciones'=>$bases,'partidas'=>$partidas,'total'=>count($bases)]);
