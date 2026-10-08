<?php
require_once __DIR__.'/../config/bootstrap.php';
$uri = $_SERVER['REQUEST_URI'] ?? '';
$path = parse_url($uri, PHP_URL_PATH);
$path = trim(str_replace('/api/consultoria', '', $path), '/');
$segments = explode('/', $path);
$action = $segments[0] ?? '';

if ($action === 'presupuesto-pdf') {
    $_GET['id'] = $segments[1] ?? 0;
    require __DIR__.'/presupuesto-pdf.php';
    exit;
}
if ($action === 'informe-cliente-pdf') {
    require __DIR__.'/informe-cliente-pdf.php';
    exit;
}
if ($action === 'visita-pdf') {
    $_GET['id'] = $segments[1] ?? 0;
    require __DIR__.'/visita-pdf.php';
    exit;
}
if ($action === 'albaran-pdf') {
    $_GET['id'] = $segments[1] ?? 0;
    require __DIR__.'/albaran-pdf.php';
    exit;
}
if ($action === 'factura-pdf') {
    $_GET['id'] = $segments[1] ?? 0;
    require __DIR__.'/factura-pdf.php';
    exit;
}
if ($action === 'cierre-pdf') {
    require __DIR__.'/cierre-pdf.php';
    exit;
}

// Rutas API normales
$method = $_SERVER['REQUEST_METHOD'];
$subId = $segments[1] ?? null;
if ($subId && is_numeric($subId)) {
    $_GET['id'] = (int)$subId;
}

if ($action === 'servicios') { require __DIR__.'/servicios.php'; exit; }
if ($action === 'presupuestos') { require __DIR__.'/presupuestos.php'; exit; }
if ($action === 'trabajos') { require __DIR__.'/trabajos.php'; exit; }
if ($action === 'visitas') { require __DIR__.'/visitas.php'; exit; }
if ($action === 'gastos') { require __DIR__.'/gastos.php'; exit; }
if ($action === 'albaranes') { require __DIR__.'/albaranes.php'; exit; }
if ($action === 'facturas') { require __DIR__.'/facturas.php'; exit; }
if ($action === 'historial') { require __DIR__.'/historial.php'; exit; }

header('Content-Type: application/json');
echo json_encode(['module'=>'consultoria','status'=>'ok','action'=>$action]);
