<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::requireSuperAdmin();

if($method==='GET'){
    $limit=(int)($_GET['limit']??20);
    $unread=getParam('unread','');
    $where='WHERE user_id=?';$params=[$user['id']];
    if($unread==='1'){$where.=' AND `read`=0';}
    $notifs=Database::all("SELECT * FROM notifications $where ORDER BY created_at DESC LIMIT $limit",$params);
    $total_unread=(int)(Database::get("SELECT COUNT(*) as cnt FROM notifications WHERE user_id=? AND `read`=0",[$user['id']])['cnt']??0);
    Response::success(['notifications'=>$notifs,'total_unread'=>$total_unread]);
}

if($method==='POST'){
    $body=getBody();
    $action=$body['action']??'';
    if($action==='mark_read'){
        $id=(int)($body['id']??0);
        if($id) Database::run("UPDATE notifications SET `read`=1 WHERE id=? AND user_id=?",[$id,$user['id']]);
        else Database::run("UPDATE notifications SET `read`=1 WHERE user_id=?",[$user['id']]);
        Response::success([],'Marcado como leído');
    }
    Response::error('Acción no válida',400);
}
Response::error('Metodo no permitido',405);
