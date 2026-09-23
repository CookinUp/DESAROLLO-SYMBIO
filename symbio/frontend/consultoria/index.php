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

// Para otras rutas, responder con info del módulo
header('Content-Type: application/json');
echo json_encode(['module'=>'consultoria','status'=>'ok','action'=>$action]);
