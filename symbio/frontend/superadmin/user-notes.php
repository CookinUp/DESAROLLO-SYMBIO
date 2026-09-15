<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::requireSuperAdmin();
$userId=(int)($_GET['id']??0);if(!$userId)Response::error('ID requerido',400);

if($method==='GET'){
    $u=Database::get('SELECT id,first_name,last_name,email,role,internal_notes,coste_cero FROM users WHERE id=?',[$userId]);
    if(!$u)Response::notFound('Usuario no encontrado');
    Response::success(['user'=>$u]);
}
if($method==='PUT'){
    $body=getBody();
    Database::run('UPDATE users SET internal_notes=?,coste_cero=?,updated_at=NOW() WHERE id=?',
        [sanitize($body['internalNotes']??''),isset($body['costeCero'])?(int)$body['costeCero']:0,$userId]);
    Response::success([],'Notas actualizadas');
}
Response::error('Método no permitido',405);
