<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
Auth::requireSuperAdmin();
$search=getParam('search','');$role=getParam('role','');$clientId=getParam('clientId','');$page=max(1,(int)getParam('page',1));$limit=min(50,max(1,(int)getParam('limit',20)));$offset=($page-1)*$limit;
$where="WHERE u.role!='superadmin'";$params=[];if($search){$where.=' AND (u.first_name LIKE ? OR u.last_name LIKE ? OR u.email LIKE ?)';$params[]="%$search%";$params[]="%$search%";$params[]="%$search%";}if($role){$where.=' AND u.role=?';$params[]=$role;}if($clientId){$where.=' AND u.client_id=?';$params[]=(int)$clientId;}
$users=Database::all("SELECT u.id,u.uuid,u.client_id,u.first_name,u.last_name,u.email,u.role,u.is_active,u.email_verified,u.last_login_at,u.created_at,COALESCE(u.internal_notes,'') as internal_notes,COALESCE(u.coste_cero,0) as coste_cero,c.company_name FROM users u LEFT JOIN clients c ON u.client_id=c.id $where ORDER BY u.created_at DESC LIMIT $limit OFFSET $offset",$params);
$total=Database::get("SELECT COUNT(*) as cnt FROM users u $where",$params);Response::success(['users'=>$users,'total'=>(int)$total['cnt'],'page'=>$page,'limit'=>$limit]);
