<?php
require_once __DIR__.'/../config/bootstrap.php';
$user=Auth::authenticate();
$clientId=(int)($user['clientId']??0);
$result=['clientId'=>$clientId,'role'=>$user['role'],'step'=>'init'];
try{
    $r=Database::get('SELECT COUNT(*) as cnt FROM suppliers WHERE client_id=? AND is_active=1',[$clientId]);
    $result['suppliers']=$r['cnt'];
    $result['step']='suppliers_ok';
    $r2=Database::get('SELECT COUNT(*) as cnt FROM fichas_tecnicas WHERE client_id=? AND is_active=1',[$clientId]);
    $result['fichas']=$r2['cnt'];
    $result['step']='fichas_ok';
    $r3=Database::get("SELECT AVG(cost_per_portion) as avg FROM fichas_tecnicas WHERE client_id=? AND is_active=1 AND cost_per_portion>0",[$clientId]);
    $result['avg_cost']=$r3['avg'];
    $result['step']='all_ok';
}catch(Exception $e){
    $result['error']=$e->getMessage();
}
Response::success($result);
