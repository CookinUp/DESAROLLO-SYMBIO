<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$menuId=(int)($_GET['menu_id']??0);if(!$menuId)Response::error('ID de menú requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$menu=$isSA?Database::get('SELECT * FROM menus_eventos WHERE id=? AND is_active=1',[$menuId]):Database::get('SELECT * FROM menus_eventos WHERE id=? AND client_id=? AND is_active=1',[$menuId,$clientId]);
if(!$menu)Response::notFound('Menú no encontrado');

if($method==='POST'||$method==='PUT'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $body=getBody();
    $bebida=sanitize($body['bebida']??'');
    $costeBebida=(float)($body['costeBebida']??0);
    $aperitivoFichaId=!empty($body['aperitivoFichaId'])?(int)$body['aperitivoFichaId']:null;
    $aperitivoNombre=sanitize($body['aperitivoNombre']??'');
    $costeAperitivo=(float)($body['costeAperitivo']??0);
    // Si aperitivo es ficha técnica, calcular coste
    if($aperitivoFichaId){
        $ficha=Database::get('SELECT cost_per_portion,name FROM fichas_tecnicas WHERE id=?',[$aperitivoFichaId]);
        if($ficha){$costeAperitivo=(float)($ficha['cost_per_portion']??0);$aperitivoNombre=$ficha['name'];}
    }
    $existing=Database::get('SELECT id FROM menu_copa_bienvenida WHERE menu_id=?',[$menuId]);
    if($existing){
        Database::run('UPDATE menu_copa_bienvenida SET bebida=?,coste_bebida=?,aperitivo_ficha_id=?,aperitivo_nombre=?,coste_aperitivo=? WHERE menu_id=?',[$bebida,$costeBebida,$aperitivoFichaId,$aperitivoNombre,$costeAperitivo,$menuId]);
    }else{
        Database::run('INSERT INTO menu_copa_bienvenida (menu_id,bebida,coste_bebida,aperitivo_ficha_id,aperitivo_nombre,coste_aperitivo) VALUES (?,?,?,?,?,?)',[$menuId,$bebida,$costeBebida,$aperitivoFichaId,$aperitivoNombre,$costeAperitivo]);
    }
    Response::success([],'Copa de bienvenida guardada');
}
Response::error('Metodo no permitido',405);
