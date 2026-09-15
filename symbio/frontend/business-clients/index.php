<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)$user['clientId'];

if($method==='GET'){
    $search=getParam('search','');$page=max(1,(int)getParam('page',1));$limit=min(100,max(1,(int)getParam('limit',20)));$offset=($page-1)*$limit;
    $where='WHERE bc.client_id=? AND bc.is_active=1';$params=[$clientId];
    if($search){$where.=' AND (bc.name LIKE ? OR bc.nif LIKE ? OR bc.city LIKE ?)';$params[]="%$search%";$params[]="%$search%";$params[]="%$search%";}
    $clients=Database::all("SELECT bc.*,(SELECT COUNT(*) FROM restaurants r WHERE r.business_client_id=bc.id AND r.is_active=1) as restaurant_count FROM business_clients bc $where ORDER BY bc.name ASC LIMIT $limit OFFSET $offset",$params);
    $total=Database::get("SELECT COUNT(*) as cnt FROM business_clients bc $where",$params);
    Response::success(['clients'=>$clients,'total'=>(int)$total['cnt'],'page'=>$page,'limit'=>$limit]);
}

if($method==='POST'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $body=getBody();$name=sanitize($body['name']??'');if(!$name)Response::error('El nombre del cliente es requerido',400);
    Database::run("INSERT INTO business_clients (client_id,nif,name,address,postal_code,city,province,country,phone,email,website,contact_name,contact_role,contact_phone,contact_email,payment_method,applies_vat,vat_rate,notes,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",[$clientId,sanitize($body['nif']??''),$name,sanitize($body['address']??''),sanitize($body['postalCode']??''),sanitize($body['city']??''),sanitize($body['province']??''),sanitize($body['country']??'España'),sanitize($body['phone']??''),sanitize($body['email']??''),sanitize($body['website']??''),sanitize($body['contactName']??''),sanitize($body['contactRole']??''),sanitize($body['contactPhone']??''),sanitize($body['contactEmail']??''),sanitize($body['paymentMethod']??''),isset($body['appliesVat'])?(int)$body['appliesVat']:0,!empty($body['vatRate'])?(float)$body['vatRate']:0,sanitize($body['notes']??''),$user['email']]);
    $newId=(int)Database::lastInsertId();
    logActivity($user['id'],$clientId,'create_business_client','business_client',$newId);
    Response::success(['id'=>$newId],'Cliente creado correctamente',201);
}
Response::error('Metodo no permitido',405);
