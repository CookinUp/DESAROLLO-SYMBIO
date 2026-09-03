<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$menuId=(int)($_GET['menu_id']??0);if(!$menuId)Response::error('ID de menú requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$menu=$isSA?Database::get('SELECT * FROM menus_eventos WHERE id=? AND is_active=1',[$menuId]):Database::get('SELECT * FROM menus_eventos WHERE id=? AND client_id=? AND is_active=1',[$menuId,$clientId]);
if(!$menu)Response::notFound('Menú no encontrado');

if($method==='POST'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $body=getBody();
    $fichaId=(int)($body['fichaId']??0);if(!$fichaId)Response::error('ID de ficha requerido',400);
    $ficha=Database::get('SELECT * FROM fichas_tecnicas WHERE id=? AND is_active=1',[$fichaId]);
    if(!$ficha)Response::notFound('Ficha no encontrada');
    $nPax=(int)($body['nPax']??1);if($nPax<1)$nPax=1;
    $coste=round((float)($ficha['cost_per_portion']??0)*$nPax,4);
    $costePax=(float)($ficha['cost_per_portion']??0);
    $maxOrder=Database::get('SELECT MAX(sort_order) as mo FROM menu_composicion WHERE menu_id=?',[$menuId]);
    $sortOrder=((int)($maxOrder['mo']??0))+1;
    Database::run('INSERT INTO menu_composicion (menu_id,ficha_id,n_pax,coste,coste_pax,sort_order) VALUES (?,?,?,?,?,?)',[$menuId,$fichaId,$nPax,$coste,$costePax,$sortOrder]);
    $newId=(int)Database::lastInsertId();
    Response::success(['id'=>$newId],'Ficha añadida al menú',201);
}
if($method==='PUT'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $itemId=(int)($_GET['item_id']??0);if(!$itemId)Response::error('ID de item requerido',400);
    $body=getBody();$nPax=(int)($body['nPax']??1);if($nPax<1)$nPax=1;
    $item=Database::get('SELECT mc.*,ft.cost_per_portion FROM menu_composicion mc JOIN fichas_tecnicas ft ON mc.ficha_id=ft.id WHERE mc.id=? AND mc.menu_id=?',[$itemId,$menuId]);
    if(!$item)Response::notFound('Item no encontrado');
    $coste=round((float)($item['cost_per_portion']??0)*$nPax,4);
    $costePax=(float)($item['cost_per_portion']??0);
    Database::run('UPDATE menu_composicion SET n_pax=?,coste=?,coste_pax=? WHERE id=?',[$nPax,$coste,$costePax,$itemId]);
    Response::success([],'Item actualizado');
}
if($method==='DELETE'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $itemId=(int)($_GET['item_id']??0);if(!$itemId)Response::error('ID de item requerido',400);
    Database::run('DELETE FROM menu_composicion WHERE id=? AND menu_id=?',[$itemId,$menuId]);
    Response::success([],'Ficha eliminada del menú');
}
Response::error('Metodo no permitido',405);
