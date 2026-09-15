<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$carta=$isSA?Database::get('SELECT * FROM cartas WHERE id=? AND is_active=1',[$cartaId]):Database::get('SELECT * FROM cartas WHERE id=? AND client_id=? AND is_active=1',[$cartaId,$clientId]);
if(!$carta)Response::notFound('Carta no encontrada');

// Obtener todas las fichas de la carta
$fichas=Database::all('SELECT ficha_id FROM carta_fichas WHERE carta_id=? AND is_active=1',[$cartaId]);
$ingredientes=[];$seen=[];

foreach($fichas as $f){
    $fichaId=$f['ficha_id'];
    // Ingredientes directos de la ficha (solo productos, no subrecetas)
    $ings=Database::all("SELECT DISTINCT p.id,p.name,p.unit,s.name as supplier_name FROM ficha_ingredients fi JOIN products p ON fi.product_id=p.id LEFT JOIN suppliers s ON p.supplier_id=s.id WHERE fi.ficha_id=? AND fi.product_id IS NOT NULL AND p.is_semi_processed=0 AND (p.family_id NOT IN (38,39,40,41) OR p.family_id IS NULL)",[$fichaId]);
    foreach($ings as $ing){
        $key=$ing['id'];
        if(!isset($seen[$key])){$seen[$key]=true;$ingredientes[]=['product_id'=>$ing['id'],'name'=>$ing['name'],'unit'=>$ing['unit'],'supplier_name'=>$ing['supplier_name']??'—'];}
    }
    // Ingredientes de subrecetas base vinculadas (solo materias primas)
    $subs=Database::all('SELECT base_recipe_id FROM ficha_base_recipes WHERE ficha_id=?',[$fichaId]);
    foreach($subs as $sub){
        $subIngs=Database::all("SELECT DISTINCT p.id,p.name,p.unit,s.name as supplier_name FROM base_recipe_ingredients bri JOIN products p ON bri.product_id=p.id LEFT JOIN suppliers s ON p.supplier_id=s.id WHERE bri.base_recipe_id=? AND bri.product_id IS NOT NULL AND p.is_semi_processed=0 AND (p.family_id NOT IN (38,39,40,41) OR p.family_id IS NULL)",[$sub['base_recipe_id']]);
        foreach($subIngs as $ing){
            $key=$ing['id'];
            if(!isset($seen[$key])){$seen[$key]=true;$ingredientes[]=['product_id'=>$ing['id'],'name'=>$ing['name'],'unit'=>$ing['unit'],'supplier_name'=>$ing['supplier_name']??'—'];}
        }
    }
}

// Ordenar por proveedor y nombre
usort($ingredientes,fn($a,$b)=>strcmp($a['supplier_name'].$a['name'],$b['supplier_name'].$b['name']));
Response::success(['ingredientes'=>$ingredientes,'total'=>count($ingredientes)]);
