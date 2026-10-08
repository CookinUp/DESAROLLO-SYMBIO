<?php
require_once __DIR__.'/../config/bootstrap.php';
$user = Auth::authenticate();
$clientId = (int)($user['clientId'] ?? 0);
$isSA = $user['role'] === 'superadmin';
$baseRecipeId = (int)($_GET['base_recipe_id'] ?? 0);
if (!$baseRecipeId) Response::error('base_recipe_id requerido', 400);

$clientFilter = $isSA ? '' : ' AND ft.client_id=' . $clientId;

// Fichas que usan esta receta como subreceta en ficha_ingredients
$fichas1 = Database::all(
    "SELECT DISTINCT ft.id, ft.name, ft.pvp, ft.partida_id, p.name as family
     FROM fichas_tecnicas ft
     JOIN ficha_ingredients fi ON fi.ficha_id = ft.id
     LEFT JOIN partidas p ON ft.partida_id = p.id
     WHERE fi.sub_recipe_id = ? AND ft.is_active = 1 $clientFilter",
    [$baseRecipeId]
);

// Fichas que usan esta receta en ficha_base_recipes
$fichas2 = Database::all(
    "SELECT DISTINCT ft.id, ft.name, ft.pvp, ft.partida_id, p.name as family
     FROM fichas_tecnicas ft
     JOIN ficha_base_recipes fbr ON fbr.ficha_id = ft.id
     LEFT JOIN partidas p ON ft.partida_id = p.id
     WHERE fbr.base_recipe_id = ? AND ft.is_active = 1 $clientFilter",
    [$baseRecipeId]
);

// Combinar y deduplicar
$all = array_merge($fichas1, $fichas2);
$unique = [];
$seen = [];
foreach ($all as $f) {
    if (!in_array($f['id'], $seen)) {
        $seen[] = $f['id'];
        $unique[] = $f;
    }
}

Response::success(['fichas' => $unique, 'total' => count($unique)]);
