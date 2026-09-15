<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
if($method==='GET'){
    $user=Auth::requireAdminOrSuperAdmin();
    if($user['role']==='superadmin'){
        $search=getParam('search','');$clientId=getParam('clientId','');$role=getParam('role','');$page=max(1,(int)getParam('page',1));$limit=min(100,max(1,(int)getParam('limit',25)));$offset=($page-1)*$limit;
        $where="WHERE u.role!='superadmin'";$params=[];
        if($clientId){$where.=' AND u.client_id=?';$params[]=(int)$clientId;}
        if($search){$where.=' AND (u.first_name LIKE ? OR u.last_name LIKE ? OR u.email LIKE ?)';$params[]="%$search%";$params[]="%$search%";$params[]="%$search%";}
        if($role){$where.=' AND u.role=?';$params[]=$role;}
        $users=Database::all("SELECT u.id,u.uuid,u.first_name,u.last_name,u.email,u.role,u.restaurant_id,u.is_active,u.email_verified,u.last_login_at,u.created_at,u.client_id,c.company_name,r.name as restaurant_name,(SELECT COUNT(*) FROM devices d WHERE d.user_id=u.id AND d.is_trusted=1) as device_count FROM users u LEFT JOIN clients c ON u.client_id=c.id LEFT JOIN restaurants r ON u.restaurant_id=r.id $where ORDER BY u.created_at DESC LIMIT $limit OFFSET $offset",$params);
        $total=Database::get("SELECT COUNT(*) as cnt FROM users u $where",$params);
        Response::success(['users'=>$users,'total'=>(int)$total['cnt'],'page'=>$page,'limit'=>$limit,'readonly'=>true]);
    }else{
        Auth::requireActiveLicense($user);$clientId=$user['clientId'];
        $users=Database::all("SELECT u.id,u.uuid,u.first_name,u.last_name,u.email,u.role,u.restaurant_id,u.is_active,u.email_verified,u.last_login_at,u.created_at,r.name as restaurant_name,(SELECT COUNT(*) FROM devices d WHERE d.user_id=u.id AND d.is_trusted=1) as device_count FROM users u LEFT JOIN restaurants r ON u.restaurant_id=r.id WHERE u.client_id=? AND u.role!='superadmin' ORDER BY u.role,u.first_name",[$clientId]);
        $license=Database::get('SELECT p.max_users FROM licenses l JOIN plans p ON l.plan_id=p.id WHERE l.client_id=? ORDER BY l.created_at DESC LIMIT 1',[$clientId]);
        $maxUsers=(int)($license['max_users']??1);
        Response::success(['users'=>$users,'total'=>count($users),'maxUsers'=>$maxUsers,'canAddMore'=>$maxUsers===-1||count($users)<$maxUsers]);
    }
}
if($method==='POST'){
    $user=Auth::requireAdmin();Auth::requireActiveLicense($user);Auth::blockIfReadOnly();
    $body=getBody();$firstName=sanitize($body['firstName']??'');$lastName=sanitize($body['lastName']??'');$email=strtolower(trim($body['email']??''));$password=$body['password']??'';$role=sanitize($body['role']??'');$restaurantId=!empty($body['restaurantId'])?(int)$body['restaurantId']:null;$clientId=$user['clientId'];
    if(!in_array($role,['chef','staff']))Response::error('Rol no permitido. Solo chef o staff.',400);
    $license=Database::get('SELECT p.max_users FROM licenses l JOIN plans p ON l.plan_id=p.id WHERE l.client_id=? ORDER BY l.created_at DESC LIMIT 1',[$clientId]);
    $currentCount=Database::get('SELECT COUNT(*) as cnt FROM users WHERE client_id=? AND is_active=1',[$clientId]);
    $maxUsers=(int)($license['max_users']??1);if($maxUsers!==-1&&(int)$currentCount['cnt']>=$maxUsers)Response::error("Has alcanzado el limite de $maxUsers usuarios.",403,'USER_LIMIT_REACHED');
    // Para chef/staff el admin puede asignar un username simple (se convierte a user@local si no tiene @)
    if(strpos($email,'@')===false)$email=$email.'@local';
    $existing=Database::get('SELECT id FROM users WHERE email=?',[$email]);if($existing)Response::error('Este nombre de usuario ya existe',409);
    $passwordHash=password_hash($password,PASSWORD_BCRYPT,['cost'=>12]);$userUuid=generateUuid();
    Database::run("INSERT INTO users (uuid,client_id,restaurant_id,role,first_name,last_name,email,password_hash,is_active,email_verified) VALUES (?,?,?,?,?,?,?,?,1,1)",[$userUuid,$clientId,$restaurantId,$role,$firstName,$lastName,$email,$passwordHash]);
    $newId=(int)Database::lastInsertId();logActivity($user['id'],$clientId,'create_user','user',$newId);
    // Enviar email de bienvenida al nuevo usuario
    try{
        $companyName=Database::get('SELECT company_name FROM clients WHERE id=?',[$clientId]);
        $company=$companyName?$companyName['company_name']:'SYMBIO';
        Email::sendWelcomeNewUser($email,$firstName,$company,$role);
    }catch(Throwable $eEmail){error_log('[SYMBIO] Error enviando welcome email: '.$eEmail->getMessage());}
    Response::success(['userId'=>$newId],'Usuario creado correctamente',201);
}
Response::error('Metodo no permitido',405);
