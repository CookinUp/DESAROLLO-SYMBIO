<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::requireSuperAdmin();
if($method==='GET'){
    $status=getParam('status','');$search=getParam('search','');$page=max(1,(int)getParam('page',1));$limit=min(100,max(1,(int)getParam('limit',20)));$offset=($page-1)*$limit;
    $where='WHERE 1=1';$params=[];
    if($status){$where.=' AND l.status=?';$params[]=$status;}
    if($search){$where.=' AND (c.company_name LIKE ? OR c.email LIKE ?)';$params[]="%$search%";$params[]="%$search%";}
    $licenses=Database::all("SELECT l.*,c.company_name,c.email as client_email,p.name as plan_name,p.code as plan_code,COALESCE(l.price_monthly,p.price_monthly) as price_monthly,COALESCE(l.price_yearly,p.price_yearly) as price_yearly,(SELECT COUNT(*) FROM users u WHERE u.client_id=l.client_id AND u.is_active=1) as user_count,(SELECT COUNT(*) FROM restaurants r WHERE r.client_id=l.client_id) as restaurant_count,(SELECT u2.email FROM users u2 WHERE u2.client_id=l.client_id AND u2.role='admin' LIMIT 1) as admin_email FROM licenses l JOIN clients c ON l.client_id=c.id JOIN plans p ON l.plan_id=p.id $where ORDER BY l.created_at DESC LIMIT $limit OFFSET $offset",$params);
    $total=Database::get("SELECT COUNT(*) as cnt FROM licenses l JOIN clients c ON l.client_id=c.id $where",$params);
    $stats=Database::get("SELECT COUNT(*) as total,SUM(status='active') as active,SUM(status='demo') as demo,SUM(status='grace_period') as grace,SUM(status='suspended') as suspended,SUM(status='pending_verification') as pending FROM licenses");
    Response::success(['licenses'=>$licenses,'total'=>(int)$total['cnt'],'stats'=>$stats,'page'=>$page,'limit'=>$limit]);
}
Response::error('Metodo no permitido',405);
