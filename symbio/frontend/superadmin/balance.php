<?php
require_once __DIR__.'/../config/bootstrap.php';
$user = Auth::authenticate();
if ($user['role'] !== 'superadmin') Response::forbidden('Solo superadmin');

$fechaInicio = getParam('fecha_inicio', date('Y-01-01'));
$fechaFin = getParam('fecha_fin', date('Y-12-31'));
$trimestre = getParam('trimestre', '');

// Si viene trimestre, calcular fechas
if ($trimestre) {
    $year = date('Y');
    $trimestres = [
        'T1' => [$year.'-01-01', $year.'-03-31'],
        'T2' => [$year.'-04-01', $year.'-06-30'],
        'T3' => [$year.'-07-01', $year.'-09-30'],
        'T4' => [$year.'-10-01', $year.'-12-31'],
    ];
    if (isset($trimestres[$trimestre])) {
        [$fechaInicio, $fechaFin] = $trimestres[$trimestre];
    }
}

// INGRESOS FACTURADOS (facturas de licencias cobradas)
try {
    $facturasLicencias = Database::all(
        "SELECT numero, fecha, total, iva_importe, subtotal, estado FROM symbio_facturas WHERE estado='pagada' AND fecha>=? AND fecha<=? ORDER BY fecha",
        [$fechaInicio, $fechaFin]
    );
} catch(Exception $e) { $facturasLicencias = []; }

$totalIngresosFacturados = array_sum(array_column($facturasLicencias, 'subtotal'));
$ivaRepercutidoFacturas = array_sum(array_column($facturasLicencias, 'iva_importe'));

// GASTOS (tabla superadmin_gastos tipo=gasto)
$gastos = Database::all(
    "SELECT * FROM superadmin_gastos WHERE tipo='gasto' AND is_active=1 AND fecha>=? AND fecha<=? ORDER BY fecha",
    [$fechaInicio, $fechaFin]
);
$totalGastos = array_sum(array_column($gastos, 'total'));
$totalGastosDeducibles = array_sum(array_map(fn($g) => $g['deducible'] ? (float)$g['total'] : 0, $gastos));
$ivaSoportado = array_sum(array_column($gastos, 'iva_importe'));
$baseGastos = array_sum(array_column($gastos, 'base_imponible'));

// INGRESOS EXTRACONTABLES (tipo=ingreso en superadmin_gastos)
$ingresosExtra = Database::all(
    "SELECT * FROM superadmin_gastos WHERE tipo='ingreso' AND is_active=1 AND fecha>=? AND fecha<=? ORDER BY fecha",
    [$fechaInicio, $fechaFin]
);
$totalIngresosExtra = array_sum(array_column($ingresosExtra, 'total'));

// GASTOS NO DEDUCIBLES
$gastosNoDeducibles = array_filter($gastos, fn($g) => !$g['deducible']);
$totalNoDeducible = array_sum(array_map(fn($g) => (float)$g['total'], $gastosNoDeducibles));

// CÁLCULOS BALANCE
$totalIngresos = $totalIngresosFacturados + $totalIngresosExtra;
$resultadoContable = $totalIngresosFacturados - $totalGastosDeducibles;
$resultadoReal = $totalIngresos - $totalGastos;
$ivaLiquidar = $ivaRepercutidoFacturas - $ivaSoportado;

// Por categoría gastos
$porCategoria = Database::all(
    "SELECT categoria, SUM(total) as total, COUNT(*) as cnt FROM superadmin_gastos WHERE tipo='gasto' AND is_active=1 AND fecha>=? AND fecha<=? GROUP BY categoria ORDER BY total DESC",
    [$fechaInicio, $fechaFin]
);

Response::success([
    'periodo' => ['inicio' => $fechaInicio, 'fin' => $fechaFin, 'trimestre' => $trimestre],
    'ingresos_facturados' => [
        'facturas' => $facturasLicencias,
        'total' => $totalIngresosFacturados,
        'iva' => $ivaRepercutidoFacturas,
    ],
    'ingresos_extra' => [
        'items' => $ingresosExtra,
        'total' => $totalIngresosExtra,
    ],
    'gastos' => [
        'items' => $gastos,
        'total' => $totalGastos,
        'deducible' => $totalGastosDeducibles,
        'no_deducible' => $totalNoDeducible,
        'iva_soportado' => $ivaSoportado,
        'base' => $baseGastos,
        'por_categoria' => $porCategoria,
    ],
    'balance' => [
        'total_ingresos' => $totalIngresos,
        'total_gastos' => $totalGastos,
        'resultado_contable' => $resultadoContable,
        'resultado_real' => $resultadoReal,
        'iva_liquidar' => $ivaLiquidar,
        'iva_repercutido' => $ivaRepercutidoFacturas,
        'iva_soportado' => $ivaSoportado,
    ],
]);
