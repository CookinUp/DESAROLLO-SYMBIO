<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();
if($user['role']==='superadmin')Response::success(['show'=>false]);
$clientId=(int)($user['clientId']??0);
if(!$clientId)Response::success(['show'=>false]);

// Verificar si ya completó o saltó el onboarding
$prog=Database::get('SELECT * FROM onboarding_progress WHERE client_id=?',[$clientId]);
if($prog&&($prog['completed']||$prog['skipped'])){
    Response::success(['show'=>false,'progress'=>$prog]);
}

// Si no existe registro, es la primera vez
if(!$prog){
    // Verificar si ya tiene datos (usuario existente antes del onboarding)
    $hasRestaurant=Database::get('SELECT id FROM restaurants WHERE client_id=? AND is_active=1 LIMIT 1',[$clientId]);
    if($hasRestaurant){
        // Usuario existente, marcar como completado
        Database::run('INSERT INTO onboarding_progress (client_id,completed,step_empresa,step_restaurante,step_productos,step_usuario) VALUES (?,1,1,1,1,1) ON DUPLICATE KEY UPDATE completed=1',[$clientId]);
        Response::success(['show'=>false]);
    }
    // Nuevo usuario, crear registro
    Database::run('INSERT IGNORE INTO onboarding_progress (client_id) VALUES (?)',[$clientId]);
    $prog=Database::get('SELECT * FROM onboarding_progress WHERE client_id=?',[$clientId]);
}

// Calcular paso actual
$step=1;
if($prog['step_empresa'])$step=2;
if($prog['step_restaurante'])$step=3;
if($prog['step_productos'])$step=4;
if($prog['step_usuario'])$step=5;

Response::success(['show'=>true,'step'=>$step,'progress'=>$prog]);
