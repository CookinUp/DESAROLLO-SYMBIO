<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='DELETE')Response::error('Metodo no permitido',405);
$user=Auth::requireSuperAdmin();
$id=(int)($_GET['id']??0);
if(!$id)Response::error('ID de licencia requerido',400);

$license=Database::get('SELECT * FROM licenses WHERE id=?',[$id]);
if(!$license)Response::notFound('Licencia no encontrada');

$clientId=$license['client_id'];

// Eliminar en cascada todo lo relacionado con el cliente
// 1. Usuarios del cliente
Database::run('DELETE FROM users WHERE client_id=?',[$clientId]);

// 2. Dispositivos/sesiones
try{Database::run('DELETE FROM user_devices WHERE client_id=?',[$clientId]);}catch(Exception $e){}

// 3b. Proveedores propios del cliente (no los globales)
try{Database::run('DELETE FROM suppliers WHERE client_id=?',[$clientId]);}catch(Exception $e){}
try{Database::run('DELETE FROM products WHERE client_id=?',[$clientId]);}catch(Exception $e){}

// 3. Restaurantes y business clients
try{Database::run('DELETE FROM restaurants WHERE client_id=?',[$clientId]);}catch(Exception $e){}
try{Database::run('DELETE FROM business_clients WHERE client_id=?',[$clientId]);}catch(Exception $e){}

// 4. Licencia
Database::run('DELETE FROM licenses WHERE id=?',[$id]);

// 5. Cliente
Database::run('DELETE FROM clients WHERE id=?',[$clientId]);

Response::success([],'Licencia, usuarios y todos los datos del cliente eliminados correctamente');
