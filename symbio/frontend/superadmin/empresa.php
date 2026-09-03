<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::requireSuperAdmin();

if($method==='GET'){
    $empresa=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');
    if(!$empresa)$empresa=['company_name'=>'CookinUp Servicios Gastronómicos','nombre_comercial'=>'','email'=>'admin@cookinup.es','website'=>'https://symbio.cookinup.es'];
    Response::success(['empresa'=>$empresa]);
}
if($method==='PUT'){
    $body=getBody();
    $empresa=Database::get('SELECT id FROM superadmin_empresa ORDER BY id LIMIT 1');
    $fields=[
        sanitize($body['companyName']??''),
        sanitize($body['nombreComercial']??''),
        sanitize($body['taxId']??''),
        sanitize($body['address']??''),
        sanitize($body['city']??''),
        sanitize($body['province']??''),
        sanitize($body['postalCode']??''),
        sanitize($body['country']??'España'),
        sanitize($body['phone']??''),
        sanitize($body['email']??''),
        sanitize($body['website']??''),
        sanitize($body['iban']??''),
        sanitize($body['banco']??''),
        sanitize($body['notasFactura']??''),
    ];
    if($empresa){
        $fields[]=$empresa['id'];
        Database::run("UPDATE superadmin_empresa SET company_name=?,nombre_comercial=?,tax_id=?,address=?,city=?,province=?,postal_code=?,country=?,phone=?,email=?,website=?,iban=?,banco=?,notas_factura=?,updated_at=NOW() WHERE id=?",$fields);
    }else{
        Database::run("INSERT INTO superadmin_empresa (company_name,nombre_comercial,tax_id,address,city,province,postal_code,country,phone,email,website,iban,banco,notas_factura) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",$fields);
    }
    Response::success([],'Perfil de empresa actualizado');
}
Response::error('Método no permitido',405);
