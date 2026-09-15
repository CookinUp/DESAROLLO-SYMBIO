<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();
$clientId=(int)($user['clientId']??0);
if(!$clientId)Response::error('Cliente no identificado',400);
$body=getBody();
$action=sanitize($body['action']??'');

// Asegurar que existe el registro
Database::run('INSERT IGNORE INTO onboarding_progress (client_id) VALUES (?)',[$clientId]);

switch($action){
    case 'complete_step':
        $step=sanitize($body['step']??'');
        $allowed=['step_empresa','step_restaurante','step_productos','step_usuario'];
        if(!in_array($step,$allowed))Response::error('Paso no válido',400);
        Database::run("UPDATE onboarding_progress SET $step=1,updated_at=NOW() WHERE client_id=?",[$clientId]);
        Response::success([],'Paso completado');
    case 'complete':
        Database::run('UPDATE onboarding_progress SET completed=1,step_empresa=1,step_restaurante=1,step_productos=1,step_usuario=1,updated_at=NOW() WHERE client_id=?',[$clientId]);
        Response::success([],'Onboarding completado');
    case 'skip':
        Database::run('UPDATE onboarding_progress SET skipped=1,updated_at=NOW() WHERE client_id=?',[$clientId]);
        Response::success([],'Onboarding omitido');
    default:
        Response::error('Acción no válida',400);
}
