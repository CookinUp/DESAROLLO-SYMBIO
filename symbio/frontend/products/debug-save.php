<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Solo POST',405);
$user=Auth::authenticate();
$clientId=(int)($user['clientId']??0);
$body=getBody();

$result = [
    'step' => 'init',
    'role' => $user['role'],
    'clientId' => $clientId,
    'body_keys' => array_keys($body),
    'name' => $body['name'] ?? 'NO NAME',
];

// Test insert
try {
    $name = sanitize($body['name'] ?? 'TEST_DEBUG_'.time());
    $familyId = !empty($body['familyId']) ? (int)$body['familyId'] : null;
    $supplierId = !empty($body['supplierId']) ? (int)$body['supplierId'] : null;
    $unit = sanitize($body['unit'] ?? 'kg');
    $vatRate = (float)($body['vatRate'] ?? 10);
    
    Database::run(
        "INSERT INTO products (client_id,family_id,supplier_id,name,conservation_code,unit,format_quantity,format_unit,purchase_cost,waste_percent,unit_cost,net_weight,real_unit_cost,vat_rate,price_with_vat,is_vegan,is_semi_processed,notes,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [$clientId,$familyId,$supplierId,$name,'NESP',$unit,null,'',null,0,null,null,null,$vatRate,null,0,0,'',$user['email']]
    );
    $newId = (int)Database::lastInsertId();
    $result['step'] = 'insert_ok';
    $result['new_id'] = $newId;
    $result['success'] = true;
    
    // Verificar que se guardó
    $check = Database::get('SELECT id, name, client_id FROM products WHERE id=?', [$newId]);
    $result['verify'] = $check;
    
    // Limpiar
    Database::run('DELETE FROM products WHERE id=?', [$newId]);
    $result['cleanup'] = 'ok';
    
} catch(Exception $e) {
    $result['step'] = 'error';
    $result['error'] = $e->getMessage();
    $result['success'] = false;
}

Response::success($result);
