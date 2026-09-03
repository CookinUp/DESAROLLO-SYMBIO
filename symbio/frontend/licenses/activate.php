<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='PUT')Response::error('Metodo no permitido',405);
$user=Auth::requireSuperAdmin();$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de licencia requerido',400);
$body=getBody();$planCode=sanitize($body['planCode']??'basic');$billingCycle=in_array($body['billingCycle']??'monthly',['monthly','yearly'])?$body['billingCycle']:'monthly';$notes=sanitize($body['notes']??'');
$license=Database::get("SELECT l.*,u.first_name,u.email as user_email FROM licenses l JOIN users u ON u.client_id=l.client_id AND u.role='admin' WHERE l.id=?",[$id]);if(!$license)Response::notFound('Licencia no encontrada');
$plan=Database::get('SELECT * FROM plans WHERE code=?',[$planCode]);if(!$plan)Response::error('Plan no valido',400);
$periodEnd=$billingCycle==='yearly'?date('Y-m-d H:i:s',strtotime('+1 year')):date('Y-m-d H:i:s',strtotime('+1 month'));
Database::run("UPDATE licenses SET plan_id=?,status='active',billing_cycle=?,activated_at=NOW(),current_period_start=NOW(),current_period_end=?,notes=?,updated_at=NOW() WHERE id=?",[$plan['id'],$billingCycle,$periodEnd,$notes?:null,$id]);
Email::sendLicenseActivated($license['user_email'],$license['first_name'],$plan['name']);
    // Si es demo, enviar email de inicio de demo
    if($plan['code']==='demo'){
        try{Email::sendDemoStarted($license['user_email'],$license['first_name']);}
        catch(Throwable $e){error_log('[SYMBIO] Error demo email: '.$e->getMessage());}
    }logActivity($user['id'],$license['client_id'],'activate_license','license',$id);
Response::success(['plan'=>$plan['name'],'billingCycle'=>$billingCycle],'Licencia activada correctamente con plan '.$plan['name']);
