<?php
require_once __DIR__.'/../config/bootstrap.php';
$user = Auth::authenticate();
if ($user['role'] !== 'superadmin') Response::forbidden('Solo superadmin');

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $page = max(1, (int)getParam('page', 1));
    $limit = min(100, max(1, (int)getParam('limit', 20)));
    $offset = ($page - 1) * $limit;
    $categoria = getParam('categoria', '');
    $fechaInicio = getParam('fecha_inicio', '');
    $fechaFin = getParam('fecha_fin', '');
    $deducible = getParam('deducible', '');

    $tipo = getParam('tipo', '');
    $where = 'WHERE is_active=1';
    $params = [];
    if ($tipo) { $where .= ' AND tipo=?'; $params[] = $tipo; }
    if ($categoria) { $where .= ' AND categoria=?'; $params[] = $categoria; }
    if ($fechaInicio) { $where .= ' AND fecha>=?'; $params[] = $fechaInicio; }
    if ($fechaFin) { $where .= ' AND fecha<=?'; $params[] = $fechaFin; }
    if ($deducible !== '') { $where .= ' AND deducible=?'; $params[] = (int)$deducible; }

    $gastos = Database::all("SELECT * FROM superadmin_gastos $where ORDER BY fecha DESC, id DESC LIMIT $limit OFFSET $offset", $params);
    $total = Database::get("SELECT COUNT(*) as cnt FROM superadmin_gastos $where", $params);

    // KPIs
    $whereGastos = str_replace('WHERE is_active=1', "WHERE is_active=1 AND tipo='gasto'", $where);
    $whereIngresos = str_replace('WHERE is_active=1', "WHERE is_active=1 AND tipo='ingreso'", $where);
    $kpis = Database::get("SELECT 
        SUM(CASE WHEN tipo='gasto' THEN total ELSE 0 END) as total_gastos,
        SUM(CASE WHEN tipo='ingreso' THEN total ELSE 0 END) as total_ingresos,
        SUM(CASE WHEN tipo='gasto' AND deducible=1 THEN total ELSE 0 END) as total_deducible,
        SUM(CASE WHEN tipo='gasto' THEN iva_importe ELSE 0 END) as iva_soportado,
        SUM(CASE WHEN tipo='ingreso' THEN iva_importe ELSE 0 END) as iva_repercutido,
        SUM(CASE WHEN tipo='gasto' THEN base_imponible ELSE 0 END) as base_gastos,
        SUM(CASE WHEN tipo='ingreso' THEN base_imponible ELSE 0 END) as base_ingresos
        FROM superadmin_gastos $where", $params);

    // Por categoría
    $porCategoria = Database::all("SELECT categoria, SUM(total) as total, COUNT(*) as cnt FROM superadmin_gastos $where GROUP BY categoria ORDER BY total DESC", $params);

    Response::success([
        'gastos' => $gastos,
        'total' => (int)($total['cnt'] ?? 0),
        'kpis' => $kpis,
        'por_categoria' => $porCategoria,
    ]);
}

if ($method === 'POST') {
    $body = getBody();
    $concepto = sanitize($body['concepto'] ?? '');
    if (!$concepto) Response::error('Concepto requerido', 400);
    $fecha = $body['fecha'] ?? date('Y-m-d');
    $base = (float)($body['baseImponible'] ?? 0);
    $ivaPct = (float)($body['ivaPorcentaje'] ?? 0);
    $ivaImp = round($base * $ivaPct / 100, 2);
    $total = round($base + $ivaImp, 2);

    Database::run("INSERT INTO superadmin_gastos (tipo,fecha,categoria,concepto,proveedor,referencia,base_imponible,iva_porcentaje,iva_importe,total,metodo_pago,deducible,notas,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)", [
        sanitize($body['tipo'] ?? 'gasto'),
        $fecha,
        sanitize($body['categoria'] ?? 'otros'),
        $concepto,
        sanitize($body['proveedor'] ?? ''),
        sanitize($body['referencia'] ?? ''),
        $base, $ivaPct, $ivaImp, $total,
        sanitize($body['metodoPago'] ?? 'transferencia'),
        isset($body['deducible']) ? (int)$body['deducible'] : 1,
        sanitize($body['notas'] ?? ''),
        $user['email'],
    ]);
    $id = (int)Database::lastInsertId();
    Response::success(['id' => $id], 'Gasto creado', 201);
}

if ($method === 'PUT') {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) Response::error('ID requerido', 400);
    $g = Database::get('SELECT id FROM superadmin_gastos WHERE id=? AND is_active=1', [$id]);
    if (!$g) Response::notFound('Gasto no encontrado');
    $body = getBody();
    $base = (float)($body['baseImponible'] ?? 0);
    $ivaPct = (float)($body['ivaPorcentaje'] ?? 0);
    $ivaImp = round($base * $ivaPct / 100, 2);
    $total = round($base + $ivaImp, 2);
    Database::run("UPDATE superadmin_gastos SET tipo=?,fecha=?,categoria=?,concepto=?,proveedor=?,referencia=?,base_imponible=?,iva_porcentaje=?,iva_importe=?,total=?,metodo_pago=?,deducible=?,notas=?,updated_at=NOW() WHERE id=?", [
        sanitize($body['tipo'] ?? 'gasto'),
        $body['fecha'] ?? date('Y-m-d'),
        sanitize($body['categoria'] ?? 'otros'),
        sanitize($body['concepto'] ?? ''),
        sanitize($body['proveedor'] ?? ''),
        sanitize($body['referencia'] ?? ''),
        $base, $ivaPct, $ivaImp, $total,
        sanitize($body['metodoPago'] ?? 'transferencia'),
        isset($body['deducible']) ? (int)$body['deducible'] : 1,
        sanitize($body['notas'] ?? ''),
        $id,
    ]);
    Response::success([], 'Gasto actualizado');
}

if ($method === 'DELETE') {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) Response::error('ID requerido', 400);
    Database::run('UPDATE superadmin_gastos SET is_active=0 WHERE id=?', [$id]);
    Response::success([], 'Gasto eliminado');
}

Response::error('Método no permitido', 405);
