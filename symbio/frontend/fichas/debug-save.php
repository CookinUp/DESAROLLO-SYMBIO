<?php
require_once __DIR__.'/../config/bootstrap.php';
$user = Auth::authenticate();
$id = (int)($_GET['id'] ?? 0);
if (!$id) Response::error('ID requerido', 400);
$body = getBody();

// Test just the ingredients insert
$errors = [];
if (isset($body['ingredients']) && is_array($body['ingredients'])) {
    foreach ($body['ingredients'] as $i => $ing) {
        $productId = !empty($ing['productId']) ? (int)$ing['productId'] : null;
        $subRecipeId = !empty($ing['subRecipeId']) ? (int)$ing['subRecipeId'] : null;
        $qty = $ing['quantity'] ?? 0;
        $unit = (string)($ing['unit'] ?? '');
        $unitCost = $ing['unitCost'] ?? 0;
        $lineCost = $ing['lineCost'] ?? 0;
        $waste = $ing['wastePercent'] ?? 0;
        
        if ($productId === null && $subRecipeId === null) {
            $errors[] = "Row $i: both productId and subRecipeId are null";
        }
        if (!is_numeric($qty)) $errors[] = "Row $i: quantity not numeric: " . json_encode($qty);
        if (!is_numeric($unitCost)) $errors[] = "Row $i: unitCost not numeric: " . json_encode($unitCost);
        if (!is_numeric($lineCost)) $errors[] = "Row $i: lineCost not numeric: " . json_encode($lineCost);
    }
}

Response::success([
    'ingredient_count' => count($body['ingredients'] ?? []),
    'errors' => $errors,
    'first_ingredient' => $body['ingredients'][0] ?? null,
    'vatRate' => $body['vatRate'] ?? 'MISSING',
    'ratioCostIncome' => $body['ratioCostIncome'] ?? 'MISSING',
]);
