<?php
require_once __DIR__.'/../config/bootstrap.php';
// Aceptar token por GET (para descargas directas del navegador)
$tokenFromGet=getParam('token','');
if($tokenFromGet){
    $payload=JWT::decode($tokenFromGet,JWT_SECRET);
    if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');
    $user=$payload;
} else {
    $user=Auth::authenticate();
}
Auth::requireActiveLicense($user);
$type=getParam('type','base'); // base | ficha
header('Content-Type: text/csv; charset=UTF-8');
header('Content-Disposition: attachment; filename="plantilla_'.($type==='ficha'?'fichas':'recetas_base').'.csv"');
header('Cache-Control: no-cache, no-store, must-revalidate');
header('Pragma: no-cache');
echo "\xEF\xBB\xBF"; // BOM UTF-8
if($type==='ficha'){
    echo "nombre,nombre_ingles,partida,restaurante,temporada,porciones,ratio_food_cost,iva,elaboracion,vajilla,temperatura_servicio,notas,ingrediente_1,cantidad_1,unidad_1,merma_1,ingrediente_2,cantidad_2,unidad_2,merma_2,ingrediente_3,cantidad_3,unidad_3,merma_3\n";
    echo "\"Ensalada César\",\"Caesar Salad\",\"ENTRANTES\",\"\",\"TODO EL AÑO\",10,25,10,\"Paso 1: Lavar lechuga...\",\"Bol negro\",\"12-16°C\",\"\",\"COGOLLO DE LECHUGA\",1.5,\"kg\",0,\"PARMESANO\",0.25,\"kg\",0,\"ANCHOA\",0.1,\"kg\",0\n";
} else {
    echo "nombre,familia,partida,elaboracion,cantidad_neta,unidad,merma_ponderada,notas,ingrediente_1,cantidad_1,unidad_1,merma_1,ingrediente_2,cantidad_2,unidad_2,merma_2,ingrediente_3,cantidad_3,unidad_3,merma_3\n";
    echo "\"Caldo de pollo\",\"FONDOS\",\"COCINA\",\"Paso 1: Dorar los huesos...\",5,\"lt\",5,\"\",\"CARCASAS DE POLLO\",3,\"kg\",0,\"ZANAHORIA\",0.5,\"kg\",10,\"CEBOLLA\",0.3,\"kg\",15\n";
}
