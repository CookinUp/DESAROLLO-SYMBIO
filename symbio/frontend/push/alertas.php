<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);
$restaurantId=!empty($user['restaurantId'])?(int)$user['restaurantId']:(int)getParam('restaurant_id',0);

if($method==='GET'){
    $soloNoLeidas=getParam('no_leidas','1');
    $where='WHERE sa.client_id=?';$params=[$clientId];
    if($restaurantId>0){$where.=' AND sa.restaurant_id=?';$params[]=$restaurantId;}
    if($soloNoLeidas==='1')$where.=' AND sa.leida=0';
    $alertas=Database::all("SELECT sa.*,ss.nombre as producto,ss.cantidad_disponible,ss.unidad,ss.cantidad_minima FROM stock_alertas sa LEFT JOIN semielaborados_stock ss ON sa.stock_id=ss.id $where ORDER BY sa.created_at DESC LIMIT 20",$params);
    $total=(int)(Database::get("SELECT COUNT(*) as cnt FROM stock_alertas sa $where",$params)['cnt']??0);
    Response::success(['alertas'=>$alertas,'total'=>$total,'no_leidas'=>$total]);
}
if($method==='PUT'){
    // Marcar como leídas
    $body=getBody();
    $ids=$body['ids']??[];
    if(!empty($ids)&&is_array($ids)){
        $placeholders=implode(',',array_fill(0,count($ids),'?'));
        Database::run("UPDATE stock_alertas SET leida=1 WHERE id IN ($placeholders) AND client_id=?",array_merge($ids,[$clientId]));
    }else{
        // Marcar todas como leídas
        Database::run('UPDATE stock_alertas SET leida=1 WHERE client_id=? AND restaurant_id=?',[$clientId,$restaurantId]);
    }
    Response::success([],'Alertas marcadas como leídas');
}
if($method==='DELETE'){
    $body=getBody();
    $ids=$body['ids']??[];
    if(!empty($ids)&&is_array($ids)){
        $placeholders=implode(',',array_fill(0,count($ids),'?'));
        Database::run("DELETE FROM stock_alertas WHERE id IN ($placeholders) AND client_id=?",array_merge($ids,[$clientId]));
    }else{
        // Eliminar todas las leídas del cliente/restaurante
        $where='WHERE client_id=? AND leida=1';$params=[$clientId];
        if($restaurantId>0){$where.=' AND restaurant_id=?';$params[]=$restaurantId;}
        Database::run("DELETE FROM stock_alertas $where",$params);
    }
    Response::success([],'Alertas eliminadas');
}
Response::error('Metodo no permitido',405);
