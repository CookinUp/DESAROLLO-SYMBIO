<?php
require_once __DIR__.'/../config/bootstrap.php';
$user = Auth::authenticate();
$clientId = (int)($user['clientId'] ?? 0);

// Ver columnas de appcc_registros
$cols = Database::all("SHOW COLUMNS FROM appcc_registros", []);
$colNames = array_column($cols, 'Field');

// Test update sin updated_at
$id = (int)($_GET['id'] ?? 18);
$result = ['columns' => $colNames, 'has_updated_at' => in_array('updated_at', $colNames)];

try {
    if (in_array('updated_at', $colNames)) {
        Database::run("UPDATE appcc_registros SET accion_correctora=?,accion_fecha=?,updated_at=NOW() WHERE id=? AND client_id=?",
            ['TEST RESOLVER', date('Y-m-d'), $id, $clientId]);
    } else {
        Database::run("UPDATE appcc_registros SET accion_correctora=?,accion_fecha=? WHERE id=? AND client_id=?",
            ['TEST RESOLVER', date('Y-m-d'), $id, $clientId]);
    }
    $result['update'] = 'OK';
    // Revertir
    Database::run("UPDATE appcc_registros SET accion_correctora=NULL,accion_fecha=NULL WHERE id=? AND client_id=?", [$id, $clientId]);
    $result['revert'] = 'OK';
} catch(Exception $e) {
    $result['error'] = $e->getMessage();
}

Response::success($result);
