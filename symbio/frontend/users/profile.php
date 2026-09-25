<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();

if($method==='GET'){
    $fullUser=Database::get('SELECT id,uuid,first_name,last_name,email,role,phone,avatar_url,client_id,created_at FROM users WHERE id=?',[$user['id']]);
    $client=null;
    if($fullUser['client_id']){
        $client=Database::get("SELECT id,company_name,nombre_comercial,tax_id,email,phone,address,city,province,postal_code,country,website,notes,COALESCE(payment_method,'transferencia') as payment_method,COALESCE(iban,'') as iban,COALESCE(banco,'') as banco,COALESCE(titular_cuenta,'') as titular_cuenta,COALESCE(notas_pago,'') as notas_pago FROM clients WHERE id=?",[$fullUser['client_id']]);
        if($client)$client=desanitizeRow($client);
    }
    if($fullUser)$fullUser=desanitizeRow($fullUser);
    Response::success(['user'=>$fullUser,'client'=>$client]);
}
Response::error('Metodo no permitido',405);