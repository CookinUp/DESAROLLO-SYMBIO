<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='DELETE')Response::error('Metodo no permitido',405);
$user=Auth::requireSuperAdmin();$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de licencia requerido',400);
$license=Database::get('SELECT * FROM licenses WHERE id=?',[$id]);if(!$license)Response::notFound('Licencia no encontrada');
Database::run('DELETE FROM clients WHERE id=?',[$license['client_id']]);Response::success([],'Licencia y todos los datos del cliente eliminados correctamente');
