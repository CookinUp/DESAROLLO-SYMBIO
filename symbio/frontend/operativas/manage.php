<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;

$op=$isSA?Database::get("SELECT od.*,r.name as restaurant_name,c.name as carta_name FROM operativas_diarias od LEFT JOIN restaurants r ON od.restaurant_id=r.id LEFT JOIN cartas c ON od.carta_id=c.id WHERE od.id=?",[$id]):Database::get("SELECT od.*,r.name as restaurant_name,c.name as carta_name FROM operativas_diarias od LEFT JOIN restaurants r ON od.restaurant_id=r.id LEFT JOIN cartas c ON od.carta_id=c.id WHERE od.id=? AND od.client_id=?",[$id,$clientId]);
if(!$op)Response::notFound('Operativa no encontrada');
// Chef/Staff: solo su restaurante
if(in_array($user['role'],['chef','staff'])&&$userRestId>0&&(int)$op['restaurant_id']!==$userRestId)Response::notFound('Operativa no encontrada');

if($method==='GET'){
    $tareas=Database::all("SELECT ot.*,u.first_name as resp_nombre,u.last_name as resp_apellido FROM operativa_tareas ot LEFT JOIN users u ON ot.responsable_id=u.id WHERE ot.operativa_id=? ORDER BY ot.tipo,ot.sort_order,ot.id",[$id]);
    // Responsables: admin y chef (staff solo puede marcar tareas, no ser asignado)
    $users=Database::all("SELECT id,first_name,last_name,role FROM users WHERE client_id=? AND (restaurant_id=? OR role='admin') AND role!='staff' AND is_active=1 ORDER BY role,first_name",[$clientId,(int)$op['restaurant_id']]);
    Response::success(['operativa'=>$op,'tareas'=>$tareas,'users'=>$users]);
}
if($method==='PUT'){
    Auth::blockIfReadOnly();
    $body=getBody();
    Database::run("UPDATE operativas_diarias SET turno=?,chef_turno_id=?,chef_turno_nombre=?,estado=?,notas_apertura=?,notas_cierre=?,hora_apertura=?,hora_cierre=?,updated_at=NOW() WHERE id=?",
        [sanitize($body['turno']??$op['turno']),!empty($body['chefTurnoId'])?(int)$body['chefTurnoId']:$op['chef_turno_id'],sanitize($body['chefTurnoNombre']??$op['chef_turno_nombre']??''),sanitize($body['estado']??$op['estado']),sanitize($body['notasApertura']??$op['notas_apertura']??''),sanitize($body['notasCierre']??$op['notas_cierre']??''),$body['horaApertura']??$op['hora_apertura'],$body['horaCierre']??$op['hora_cierre'],$id]);
    Response::success([],'Operativa actualizada');
}
if($method==='DELETE'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    Database::run('DELETE FROM operativas_diarias WHERE id=?',[$id]);
    Response::success([],'Operativa eliminada');
}
Response::error('Metodo no permitido',405);
