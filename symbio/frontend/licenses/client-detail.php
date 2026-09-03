<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::requireSuperAdmin();
$clientId=(int)($_GET['clientId']??0);if(!$clientId)Response::error('ID de cliente requerido',400);

$client=Database::get('SELECT * FROM clients WHERE id=?',[$clientId]);
if(!$client)Response::notFound('Cliente no encontrado');

$license=Database::get("SELECT l.*,p.name as plan_name,p.code as plan_code,p.max_users,p.max_restaurants,COALESCE(l.price_monthly,p.price_monthly) as effective_price_monthly,COALESCE(l.price_yearly,p.price_yearly) as effective_price_yearly FROM licenses l JOIN plans p ON l.plan_id=p.id WHERE l.client_id=? ORDER BY l.created_at DESC LIMIT 1",[$clientId]);

$users=Database::all("SELECT u.id,u.first_name,u.last_name,u.email,u.role,u.phone,u.avatar_url,u.is_active,u.email_verified,u.last_login_at,u.created_at,r.name as restaurant_name FROM users u LEFT JOIN restaurants r ON u.restaurant_id=r.id WHERE u.client_id=? ORDER BY u.role,u.first_name",[$clientId]);

$restaurants=Database::all("SELECT r.id,r.name,r.address,r.city,r.province,r.phone,r.email,r.website,r.capacity_diners,r.is_active FROM restaurants r WHERE r.client_id=? ORDER BY r.name",[$clientId]);

$businessClients=Database::all("SELECT id,name,nif,email,phone,city,country FROM business_clients WHERE client_id=? ORDER BY name",[$clientId]);

$stats=[
    'total_suppliers'  => (int)(Database::get('SELECT COUNT(*) as cnt FROM suppliers WHERE client_id=? AND is_active=1',[$clientId])['cnt']??0),
    'total_products'   => (int)(Database::get('SELECT COUNT(*) as cnt FROM products WHERE client_id=? AND is_active=1',[$clientId])['cnt']??0),
    'total_recipes'    => (int)(Database::get('SELECT COUNT(*) as cnt FROM base_recipes WHERE client_id=? AND is_active=1',[$clientId])['cnt']??0),
    'total_fichas'     => (int)(Database::get('SELECT COUNT(*) as cnt FROM fichas_tecnicas WHERE client_id=? AND is_active=1',[$clientId])['cnt']??0),
    'total_cartas'     => (int)(Database::get('SELECT COUNT(*) as cnt FROM cartas WHERE client_id=? AND is_active=1',[$clientId])['cnt']??0),
    'total_menus'      => (int)(Database::get('SELECT COUNT(*) as cnt FROM menus_eventos WHERE client_id=? AND is_active=1',[$clientId])['cnt']??0),
    'total_restaurants'=> count($restaurants),
    'total_users'      => count($users),
];

Response::success(['client'=>$client,'license'=>$license,'users'=>$users,'restaurants'=>$restaurants,'businessClients'=>$businessClients,'stats'=>$stats]);
