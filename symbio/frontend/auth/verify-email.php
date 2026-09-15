<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$body=getBody();$token=trim($body['token']??'');if(!$token)Response::error('Token de verificacion requerido',400);
$user=Database::get("SELECT * FROM users WHERE email_verify_token=? AND email_verified=0 AND email_verify_expires_at>NOW()",[$token]);
if(!$user)Response::error('Token invalido o expirado',400);
try{
    Database::beginTransaction();
    Database::run("UPDATE users SET email_verified=1,email_verify_token=NULL,email_verify_expires_at=NULL,updated_at=NOW() WHERE id=?",[$user['id']]);
    Database::run("UPDATE licenses SET status='demo',verified_at=NOW(),updated_at=NOW() WHERE client_id=? AND status='pending_verification'",[$user['client_id']]);
    Database::commit();
    // Enviar email de inicio de demo tras verificar email
    try{
        $demoLic=Database::get("SELECT l.*,p.code as plan_code FROM licenses l JOIN plans p ON l.plan_id=p.id WHERE l.client_id=? AND l.status='demo' LIMIT 1",[$user['client_id']]);
        if($demoLic){Email::sendDemoStarted($user['email'],$user['first_name']);}
    }catch(Throwable $eDemo){error_log('[SYMBIO] Error demo started email: '.$eDemo->getMessage());}
    logActivity($user['id'],$user['client_id'],'email_verified','user',$user['id']);
    Response::success([],'Email verificado correctamente. Ya puedes iniciar sesion.');
}catch(Exception $e){Database::rollback();Response::error('Error interno del servidor',500);}