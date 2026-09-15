<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();
$userId=(int)$user['id'];

if($method==='GET'){
    try{
        $devices=Database::all("SELECT id,uuid,device_name,device_type,fingerprint,user_agent,ip_address,last_seen_at,created_at,is_trusted FROM devices WHERE user_id=? ORDER BY COALESCE(last_seen_at,created_at) DESC",[$userId]);
        // rafa.dasilva@cookinup.es (id=2) no tiene límite de dispositivos
        $isUnlimited=($user['id']==2||$user['email']==='rafa.dasilva@cookinup.es');
        $maxDevices=$isUnlimited?999:(MAX_DEVICES_PER_USER??3);
        Response::success(['devices'=>$devices,'count'=>count($devices),'max_devices'=>$maxDevices,'unlimited'=>$isUnlimited]);
    }catch(Exception $e){
        Response::success(['devices'=>[],'count'=>0,'max_devices'=>3,'error'=>$e->getMessage()]);
    }
}

if($method==='DELETE'){
    $deviceId=getParam('deviceId','');
    if(!$deviceId)Response::error('ID de dispositivo requerido',400);
    try{
        Database::run("DELETE FROM devices WHERE user_id=? AND id=?",[$userId,(int)$deviceId]);
        Response::success([],'Dispositivo eliminado');
    }catch(Exception $e){
        Response::error('Error al eliminar dispositivo: '.$e->getMessage(),500);
    }
}

Response::error('Metodo no permitido',405);
