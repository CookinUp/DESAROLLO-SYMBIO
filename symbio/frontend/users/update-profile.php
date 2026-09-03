<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='PUT')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();
$body=getBody();
// Actualizar datos del usuario
$firstName=sanitize($body['firstName']??'');$lastName=sanitize($body['lastName']??'');$phone=sanitize($body['phone']??'');
if($firstName||$lastName||$phone!==null){
    Database::run("UPDATE users SET first_name=COALESCE(NULLIF(?,\"\"),first_name),last_name=COALESCE(NULLIF(?,\"\"),last_name),phone=?,updated_at=NOW() WHERE id=?",[$firstName,$lastName,$phone,$user['id']]);
}
// Actualizar datos del cliente si es admin
if($user['role']==='admin'&&$user['clientId']){
    $companyName=sanitize($body['companyName']??'');$companyPhone=sanitize($body['companyPhone']??'');$companyAddress=sanitize($body['companyAddress']??'');$companyCity=sanitize($body['companyCity']??'');$companyCountry=sanitize($body['companyCountry']??'');$companyWeb=sanitize($body['companyWeb']??'');$companyNotes=sanitize($body['companyNotes']??'');
    $paymentMethod=sanitize($body['paymentMethod']??'transferencia');$iban=sanitize($body['iban']??'');$banco=sanitize($body['banco']??'');$titularCuenta=sanitize($body['titularCuenta']??'');$notasPago=sanitize($body['notasPago']??'');
    // Verificar si existen columnas de pago
    $hasPay=false;try{Database::get("SELECT payment_method FROM clients LIMIT 1");$hasPay=true;}catch(Exception $e){}
    if($hasPay){
        Database::run("UPDATE clients SET company_name=COALESCE(NULLIF(?,\"\"),company_name),phone=?,address=?,city=?,country=?,website=?,notes=?,payment_method=?,iban=?,banco=?,titular_cuenta=?,notas_pago=?,updated_at=NOW() WHERE id=?",[$companyName,$companyPhone,$companyAddress,$companyCity,$companyCountry,$companyWeb,$companyNotes,$paymentMethod,$iban,$banco,$titularCuenta,$notasPago,$user['clientId']]);
    } else {
        Database::run("UPDATE clients SET company_name=COALESCE(NULLIF(?,\"\"),company_name),phone=?,address=?,city=?,country=?,website=?,notes=?,updated_at=NOW() WHERE id=?",[$companyName,$companyPhone,$companyAddress,$companyCity,$companyCountry,$companyWeb,$companyNotes,$user['clientId']]);
    }
}
logActivity($user['id'],$user['clientId']??null,'update_profile','user',$user['id']);
Response::success([],'Perfil actualizado correctamente');
