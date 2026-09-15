<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();
$clientId=(int)($user['clientId']??0);
if($method!=='GET')Response::error('Método no permitido',405);
$bcId=(int)($_GET['business_client_id']??0);
if(!$bcId)Response::error('ID de cliente requerido',400);
$bc=Database::get('SELECT * FROM business_clients WHERE id=?',[$bcId]);
if(!$bc)Response::notFound('Cliente no encontrado');
$presupuestos=Database::all("SELECT id,numero,titulo,fecha,total,estado,aceptado FROM consultoria_presupuestos WHERE client_id=? AND business_client_id=? AND is_active=1 ORDER BY fecha DESC",[$clientId,$bcId]);
$trabajos=Database::all("SELECT t.*,s.nombre as servicio_nombre FROM consultoria_trabajos t LEFT JOIN consultoria_servicios s ON t.servicio_id=s.id WHERE t.client_id=? AND t.business_client_id=? AND t.is_active=1 ORDER BY t.fecha DESC",[$clientId,$bcId]);
$albaranes=Database::all("SELECT * FROM consultoria_albaranes WHERE client_id=? AND business_client_id=? AND is_active=1 ORDER BY fecha DESC",[$clientId,$bcId]);
$facturas=Database::all("SELECT * FROM consultoria_facturas WHERE client_id=? AND business_client_id=? AND is_active=1 ORDER BY fecha DESC",[$clientId,$bcId]);
$gastos=Database::all("SELECT * FROM consultoria_gastos WHERE client_id=? AND business_client_id=? AND is_active=1 ORDER BY fecha DESC",[$clientId,$bcId]);
$visitas=Database::all("SELECT * FROM consultoria_visitas WHERE client_id=? AND business_client_id=? AND is_active=1 ORDER BY fecha_visita DESC",[$clientId,$bcId]);
$resumen=[
    'total_presupuestado'=>array_sum(array_column($presupuestos,'total')),
    'total_trabajado'=>array_sum(array_column($trabajos,'total')),
    'total_cobrado'=>array_sum(array_map(fn($t)=>$t['cobrado']?$t['total']:0,$trabajos)),
    'total_pendiente'=>array_sum(array_map(fn($t)=>!$t['cobrado']?$t['total']:0,$trabajos)),
    'total_gastos'=>array_sum(array_column($gastos,'total')),
    'total_facturas'=>array_sum(array_column($facturas,'total')),
    'n_visitas'=>count($visitas),
];
Response::success(['cliente'=>$bc,'presupuestos'=>$presupuestos,'trabajos'=>$trabajos,'albaranes'=>$albaranes,'facturas'=>$facturas,'gastos'=>$gastos,'visitas'=>$visitas,'resumen'=>$resumen]);
