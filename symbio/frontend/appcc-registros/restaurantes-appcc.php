<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=urldecode(getParam('token',''));
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))die(json_encode(['error'=>'Token invalido']));$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);
$isSA=$user['role']==='superadmin';

header('Content-Type: application/json');
$result=[
    'role'=>$user['role'],
    'clientId'=>$clientId,
    'isSA'=>$isSA,
];

// Test restaurantes
try{
    if($isSA){
        $restaurants=Database::all("SELECT id,name FROM restaurants WHERE is_active=1 ORDER BY name LIMIT 10",[]);
    }else{
        $restaurants=Database::all("SELECT id,name FROM restaurants WHERE client_id=? AND is_active=1 ORDER BY name",[$clientId]);
    }
    $result['restaurants_count']=count($restaurants);
    $result['restaurants']=$restaurants;
}catch(Exception $e){
    $result['restaurants_error']=$e->getMessage();
}

echo json_encode($result,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE);
