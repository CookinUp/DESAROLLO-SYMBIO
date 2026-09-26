<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$me=Auth::requireAdmin();Auth::requireActiveLicense($me);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de usuario requerido',400);
$clientId=(int)$me['clientId'];

// Solo puede gestionar usuarios de su mismo cliente
$target=Database::get('SELECT * FROM users WHERE id=? AND client_id=? AND role!=\'superadmin\'',[$id,$clientId]);
if(!$target)Response::notFound('Usuario no encontrado');

if($method==='GET'){
    $target['devices']=(int)(Database::get('SELECT COUNT(*) as cnt FROM devices WHERE user_id=? AND is_trusted=1',[$id])['cnt']??0);
    Response::success(['user'=>$target]);
}

if($method==='PUT'){
    Auth::blockIfReadOnly();
    $body=getBody();
    $firstName=sanitize($body['firstName']??$target['first_name']);
    $lastName=sanitize($body['lastName']??$target['last_name']);
    $role=sanitize($body['role']??$target['role']);
    $restaurantId=isset($body['restaurantId'])&&$body['restaurantId']!==''?(int)$body['restaurantId']:null;
    $isActive=isset($body['isActive'])?(int)$body['isActive']:(int)$target['is_active'];

    // Admin no puede cambiar su propio rol
    if($id===$me['id'])Response::error('No puedes editar tu propio usuario',403);
    if(!in_array($role,['chef','staff']))Response::error('Rol no permitido',400);

    Database::run('UPDATE users SET first_name=?,last_name=?,role=?,restaurant_id=?,is_active=?,updated_at=NOW() WHERE id=?',
        [$firstName,$lastName,$role,$restaurantId,$isActive,$id]);

    // Actualizar contraseña si se proporciona
    if(!empty($body['password'])&&strlen($body['password'])>=8){
        $hash=password_hash($body['password'],PASSWORD_BCRYPT,['cost'=>12]);
        Database::run('UPDATE users SET password_hash=? WHERE id=?',[$hash,$id]);
    }

    logActivity($me['id'],$clientId,'update_user','user',$id);
    Response::success([],'Usuario actualizado correctamente');
}

if($method==='DELETE'){
    // hard=1 elimina definitivamente de la BD
    $hard=(int)($_GET['hard']??0);
    Auth::blockIfReadOnly();
    if($id===$me['id'])Response::error('No puedes eliminarte a ti mismo',403);
    if($target['role']==='admin')Response::error('No puedes eliminar al administrador principal',403);
    if($hard){
        // Eliminación definitiva de la BD
        Database::run('DELETE FROM users WHERE id=? AND client_id=?',[$id,$clientId]);
        logActivity($me['id'],$clientId,'hard_delete_user','user',$id);
    } else {
        // Soft delete (desactivar)
        Database::run('UPDATE users SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
        logActivity($me['id'],$clientId,'delete_user','user',$id);
    }
    Response::success([],'Usuario desactivado correctamente');
}
Response::error('Metodo no permitido',405);
