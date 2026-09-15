<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;

if($method==='GET'){
    $fecha=getParam('fecha','');$restaurantId=(int)getParam('restaurant_id',0);$turno=getParam('turno','');
    $page=max(1,(int)getParam('page',1));$limit=min(50,max(1,(int)getParam('limit',20)));$offset=($page-1)*$limit;
    if($isSA){$where='WHERE od.client_id IS NOT NULL';$params=[];}
    else{$where='WHERE od.client_id=?';$params=[$clientId];}
    // Chef y Staff: solo su restaurante
    if(in_array($user['role'],['chef','staff'])&&$userRestId>0){$where.=' AND od.restaurant_id=?';$params[]=$userRestId;}
    elseif($restaurantId>0){$where.=' AND od.restaurant_id=?';$params[]=$restaurantId;}
    if($fecha){$where.=' AND od.fecha=?';$params[]=$fecha;}
    if($turno){$where.=' AND od.turno=?';$params[]=$turno;}
    $ops=Database::all("SELECT od.*,r.name as restaurant_name,c.name as carta_name,u.first_name as chef_nombre,u.last_name as chef_apellido,(SELECT COUNT(*) FROM operativa_tareas ot WHERE ot.operativa_id=od.id) as total_tareas,(SELECT COUNT(*) FROM operativa_tareas ot WHERE ot.operativa_id=od.id AND ot.estado='completado') as tareas_completadas FROM operativas_diarias od LEFT JOIN restaurants r ON od.restaurant_id=r.id LEFT JOIN cartas c ON od.carta_id=c.id LEFT JOIN users u ON od.chef_turno_id=u.id $where ORDER BY od.fecha DESC,od.turno LIMIT $limit OFFSET $offset",$params);
    $total=Database::get("SELECT COUNT(*) as cnt FROM operativas_diarias od $where",$params);
    Response::success(['operativas'=>$ops,'total'=>(int)$total['cnt'],'page'=>$page,'limit'=>$limit]);
}
if($method==='POST'){
    Auth::blockIfReadOnly();
    $body=getBody();
    $restaurantId=!empty($body['restaurantId'])?(int)$body['restaurantId']:$userRestId;
    if(!$restaurantId)Response::error('Restaurante requerido',400);
    $fecha=sanitize($body['fecha']??date('Y-m-d'));
    $turno=sanitize($body['turno']??'dia_completo');
    $chefId=!empty($body['chefTurnoId'])?(int)$body['chefTurnoId']:$user['id'];
    $chefNombre=sanitize($body['chefTurnoNombre']??($user['firstName']??$user['first_name']??'').' '.($user['lastName']??$user['last_name']??''));
    Database::run("INSERT INTO operativas_diarias (client_id,restaurant_id,carta_id,fecha,turno,chef_turno_id,chef_turno_nombre,estado,notas_apertura,created_by) VALUES (?,?,?,?,?,?,?,?,?,?)",
        [$clientId,$restaurantId,!empty($body['cartaId'])?(int)$body['cartaId']:null,$fecha,$turno,$chefId,$chefNombre,'borrador',sanitize($body['notasApertura']??''),$user['email']]);
    $newId=(int)Database::lastInsertId();
    logActivity($user['id'],$clientId,'create_operativa','operativa',$newId);
    Response::success(['id'=>$newId],'Operativa creada',201);
}
Response::error('Metodo no permitido',405);
