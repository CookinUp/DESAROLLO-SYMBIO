<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='PUT')Response::error('Metodo no permitido',405);
$user=Auth::requireSuperAdmin();$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de licencia requerido',400);
$body=getBody();$reason=sanitize($body['reason']??'');
$license=Database::get("SELECT l.*,u.first_name,u.email as user_email FROM licenses l JOIN users u ON u.client_id=l.client_id AND u.role='admin' WHERE l.id=?",[$id]);if(!$license)Response::notFound('Licencia no encontrada');
Database::run("UPDATE licenses SET status='suspended',notes=?,updated_at=NOW() WHERE id=?",[$reason?:null,$id]);Database::run('UPDATE sessions SET is_revoked=1 WHERE user_id IN (SELECT id FROM users WHERE client_id=?)',[$license['client_id']]);
Email::sendLicenseSuspended($license['user_email'],$license['first_name']);logActivity($user['id'],$license['client_id'],'suspend_license','license',$id);
Response::success([],'Licencia suspendida correctamente');
