<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$menuId=(int)($_GET['menu_id']??0);if(!$menuId)Response::error('ID de menú requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$allowedRoles=['admin','chef_ejecutivo','management','chef'];
$menu=$isSA?Database::get('SELECT * FROM menus_eventos WHERE id=? AND is_active=1',[$menuId]):Database::get('SELECT * FROM menus_eventos WHERE id=? AND client_id=? AND is_active=1',[$menuId,$clientId]);
if(!$menu)Response::notFound('Menú no encontrado');

if($method==='POST'){
    if(!in_array($user['role']??'',$allowedRoles))Response::forbidden('Sin permisos');Auth::blockIfReadOnly();
    $body=getBody();
    $fichaId=(int)($body['fichaId']??0);if(!$fichaId)Response::error('ID de ficha requerido',400);
    $ficha=Database::get('SELECT * FROM fichas_tecnicas WHERE id=? AND is_active=1',[$fichaId]);
    if(!$ficha)Response::notFound('Ficha no encontrada');
    $nPax=(int)($body['nPax']??1);if($nPax<1)$nPax=1;
    $nPlatos=(int)($body['nPlatos']??1);if($nPlatos<1)$nPlatos=1;
    $pase=sanitize($body['pase']??'principales');
    $esCompartir=!empty($body['esCompartir'])?1:0;
    $precioPlato=(float)($ficha['cost_per_portion']??0);
    // Fórmula compartir: coste_pax = precio_porcion × n_platos / n_pax; total = coste_pax × n_pax
    if($esCompartir && $nPlatos>0 && $nPax>0){
        $costePax=round($precioPlato*$nPlatos/$nPax,4);
        $coste=round($costePax*$nPax,4);
    } else {
        $costePax=$precioPlato;
        $coste=round($precioPlato*$nPax,4);
    }
    $maxOrder=Database::get('SELECT MAX(sort_order) as mo FROM menu_composicion WHERE menu_id=?',[$menuId]);
    $sortOrder=((int)($maxOrder['mo']??0))+1;
    try {
        Database::run('INSERT INTO menu_composicion (menu_id,ficha_id,pase,es_compartir,n_platos,n_pax,coste,coste_pax,sort_order) VALUES (?,?,?,?,?,?,?,?,?)',[$menuId,$fichaId,$pase,$esCompartir,$nPlatos,$nPax,$coste,$costePax,$sortOrder]);
    } catch(Exception $e) {
        Database::run('INSERT INTO menu_composicion (menu_id,ficha_id,n_pax,coste,coste_pax,sort_order) VALUES (?,?,?,?,?,?)',[$menuId,$fichaId,$nPax,$coste,$costePax,$sortOrder]);
    }
    $newId=(int)Database::lastInsertId();
    Response::success(['id'=>$newId],'Ficha añadida al menú',201);
}

if($method==='PUT'){
    if(!in_array($user['role']??'',$allowedRoles))Response::forbidden('Sin permisos');Auth::blockIfReadOnly();
    $itemId=(int)($_GET['item_id']??0);if(!$itemId)Response::error('ID de item requerido',400);
    $body=getBody();

    // Mover item (reordenar)
    if(isset($body['move'])){
        $direction=$body['move']==='up'?'up':'down';
        $item=Database::get('SELECT * FROM menu_composicion WHERE id=? AND menu_id=?',[$itemId,$menuId]);
        if(!$item)Response::notFound('Item no encontrado');
        $currentOrder=(int)($item['sort_order']??0);
        if($direction==='up'){
            $swap=Database::get('SELECT * FROM menu_composicion WHERE menu_id=? AND sort_order<? ORDER BY sort_order DESC LIMIT 1',[$menuId,$currentOrder]);
        } else {
            $swap=Database::get('SELECT * FROM menu_composicion WHERE menu_id=? AND sort_order>? ORDER BY sort_order ASC LIMIT 1',[$menuId,$currentOrder]);
        }
        if($swap){
            Database::run('UPDATE menu_composicion SET sort_order=? WHERE id=?',[$swap['sort_order'],$itemId]);
            Database::run('UPDATE menu_composicion SET sort_order=? WHERE id=?',[$currentOrder,$swap['id']]);
        }
        Response::success([],'Orden actualizado');
    }

    $nPax=(int)($body['nPax']??1);if($nPax<1)$nPax=1;
    $nPlatos=isset($body['nPlatos'])?(int)$body['nPlatos']:null;
    $item=Database::get('SELECT mc.*,ft.cost_per_portion,ft.name as ficha_name FROM menu_composicion mc JOIN fichas_tecnicas ft ON mc.ficha_id=ft.id WHERE mc.id=? AND mc.menu_id=?',[$itemId,$menuId]);
    if(!$item)Response::notFound('Item no encontrado');
    $precioPlato=(float)($item['cost_per_portion']??0);
    $esCompartirItem=(int)($item['es_compartir']??0);
    $nPlatosItem=$nPlatos!==null?$nPlatos:(int)($item['n_platos']??1);
    // Fórmula compartir: coste_pax = precio_porcion × n_platos / n_pax; total = coste_pax × n_pax
    if($esCompartirItem && $nPlatosItem>0 && $nPax>0){
        $costePax=round($precioPlato*$nPlatosItem/$nPax,4);
        $coste=round($costePax*$nPax,4);
    } else {
        $costePax=$precioPlato;
        $coste=round($precioPlato*$nPax,4);
    }
    if($nPlatos!==null){
        try {
            Database::run('UPDATE menu_composicion SET n_pax=?,coste=?,coste_pax=?,n_platos=? WHERE id=?',[$nPax,$coste,$costePax,$nPlatos,$itemId]);
        } catch(Exception $e) {
            Database::run('UPDATE menu_composicion SET n_pax=?,coste=?,coste_pax=? WHERE id=?',[$nPax,$coste,$costePax,$itemId]);
        }
    } else {
        Database::run('UPDATE menu_composicion SET n_pax=?,coste=?,coste_pax=? WHERE id=?',[$nPax,$coste,$costePax,$itemId]);
    }
    Response::success([],'Item actualizado');
}

if($method==='DELETE'){
    if(!in_array($user['role']??'',$allowedRoles))Response::forbidden('Sin permisos');Auth::blockIfReadOnly();
    $itemId=(int)($_GET['item_id']??0);if(!$itemId)Response::error('ID de item requerido',400);
    Database::run('DELETE FROM menu_composicion WHERE id=? AND menu_id=?',[$itemId,$menuId]);
    Response::success([],'Ficha eliminada del menú');
}
Response::error('Metodo no permitido',405);
