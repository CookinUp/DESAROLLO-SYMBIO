<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate(); Auth::requireActiveLicense($user);
$license=Database::get("SELECT l.*,COALESCE(l.mod_appcc_registros,0) as mod_appcc_registros,p.name as plan_name,p.code as plan_code,p.max_restaurants,p.max_users,p.max_devices,p.mod_products,p.mod_suppliers,p.mod_recipes,p.mod_menus_carta,p.mod_events,p.mod_operations,p.mod_inventory,p.mod_clients,p.mod_budgets,(SELECT COUNT(*) FROM users u WHERE u.client_id=l.client_id AND u.is_active=1) as current_users,(SELECT COUNT(*) FROM restaurants r WHERE r.client_id=l.client_id AND r.is_active=1) as current_restaurants FROM licenses l JOIN plans p ON l.plan_id=p.id WHERE l.client_id=? ORDER BY l.created_at DESC LIMIT 1",[$user['clientId']]);
if(!$license)Response::notFound('Licencia no encontrada');
// Usar el max_restaurants de la licencia si tiene valor propio (override del plan)
if(array_key_exists('max_restaurants',$license)&&$license['max_restaurants']!==null&&isset($license['max_restaurants'])){
    // l.* ya tiene l.max_restaurants pero p.max_restaurants lo sobreescribe en el alias
    // Recuperar el valor real de la licencia
    $licReal=Database::get('SELECT max_restaurants FROM licenses WHERE client_id=? ORDER BY created_at DESC LIMIT 1',[$user['clientId']]);
    if($licReal&&$licReal['max_restaurants']!==null)$license['max_restaurants']=$licReal['max_restaurants'];
}
$daysLeft=null;if($license['status']==='demo'&&$license['demo_ends_at'])$daysLeft=(int)ceil((strtotime($license['demo_ends_at'])-time())/86400);elseif($license['status']==='active'&&$license['current_period_end'])$daysLeft=(int)ceil((strtotime($license['current_period_end'])-time())/86400);
Response::success(['license'=>$license,'daysLeft'=>$daysLeft]);
