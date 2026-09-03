<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$menuId=(int)($_GET['menu_id']??0);if(!$menuId)Response::error('ID de menú requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$menu=$isSA?Database::get('SELECT * FROM menus_eventos WHERE id=? AND is_active=1',[$menuId]):Database::get('SELECT * FROM menus_eventos WHERE id=? AND client_id=? AND is_active=1',[$menuId,$clientId]);
if(!$menu)Response::notFound('Menú no encontrado');

$composicion=Database::all('SELECT mc.*,ft.portions FROM menu_composicion mc JOIN fichas_tecnicas ft ON mc.ficha_id=ft.id WHERE mc.menu_id=?',[$menuId]);
$copa=Database::get('SELECT * FROM menu_copa_bienvenida WHERE menu_id=? LIMIT 1',[$menuId]);

$ingredientesMap=[];

// Extraer materias primas de una ficha técnica (resolviendo subrecetas)
function extractIngredients(int $fichaId, float $factor, array &$map): void {
    $ings=Database::all("SELECT fi.*,p.name as product_name,p.unit as product_unit,p.family_id as product_family_id,p.is_semi_processed as product_semi,s.name as supplier_name,s.logo_url as supplier_logo,s.id as supplier_id FROM ficha_ingredients fi LEFT JOIN products p ON fi.product_id=p.id LEFT JOIN suppliers s ON p.supplier_id=s.id WHERE fi.ficha_id=? ORDER BY fi.sort_order",[$fichaId]);
    foreach($ings as $ing){
        if($ing['product_id']&&!$ing['sub_recipe_id']){
            // Excluir NF y semielaborados
            if(($ing['product_semi']??0)||in_array($ing['product_family_id']??0,[38,39,40,41]))continue;
            $pid=$ing['product_id'];
            $qty=round((float)($ing['quantity']??0)*$factor,4);
            if(!isset($map[$pid])){
                $map[$pid]=['product_id'=>$pid,'name'=>$ing['product_name']??'','unit'=>$ing['product_unit']??'','supplier_id'=>$ing['supplier_id']??null,'supplier_name'=>$ing['supplier_name']??'','supplier_logo'=>$ing['supplier_logo']??'','total_qty'=>0];
            }
            $map[$pid]['total_qty']+=$qty;
        } elseif($ing['sub_recipe_id']){
            $subRecipe=Database::get('SELECT * FROM base_recipes WHERE id=? AND is_active=1',[$ing['sub_recipe_id']]);
            if($subRecipe){
                $subQty=(float)($ing['quantity']??0)*$factor;
                $netQty=(float)($subRecipe['net_quantity']??1);
                $subFactor=$netQty>0?$subQty/$netQty:$subQty;
                $visited=[];
                extractBaseRecipeIngredients((int)$ing['sub_recipe_id'],$subFactor,$map,$visited);
            }
        }
    }
}

// Extraer materias primas de una receta base (resolviendo sub-subrecetas)
function extractBaseRecipeIngredients(int $recipeId, float $factor, array &$map, array &$visited): void {
    if(isset($visited[$recipeId]))return;
    $visited[$recipeId]=true;
    $ings=Database::all("SELECT bri.*,p.name as product_name,p.unit as product_unit,COALESCE(p.family_id,0) as product_family_id,COALESCE(p.is_semi_processed,0) as product_semi,s.name as supplier_name,s.logo_url as supplier_logo,s.id as supplier_id FROM base_recipe_ingredients bri LEFT JOIN products p ON bri.product_id=p.id LEFT JOIN suppliers s ON p.supplier_id=s.id WHERE bri.base_recipe_id=? ORDER BY bri.sort_order",[$recipeId]);
    foreach($ings as $ing){
        if($ing['product_id']&&!$ing['sub_recipe_id']){
            if($ing['product_semi']||in_array($ing['product_family_id'],[38,39,40,41]))continue;
            $pid=$ing['product_id'];
            $qty=round((float)($ing['quantity']??0)*$factor,4);
            if(!isset($map[$pid])){
                $map[$pid]=['product_id'=>$pid,'name'=>$ing['product_name']??'','unit'=>$ing['product_unit']??'','supplier_id'=>$ing['supplier_id']??null,'supplier_name'=>$ing['supplier_name']??'','supplier_logo'=>$ing['supplier_logo']??'','total_qty'=>0];
            }
            $map[$pid]['total_qty']+=$qty;
        } elseif($ing['sub_recipe_id']){
            $subRecipe=Database::get('SELECT * FROM base_recipes WHERE id=? AND is_active=1',[$ing['sub_recipe_id']]);
            if($subRecipe){
                $subQty=(float)($ing['quantity']??0)*$factor;
                $netQty=(float)($subRecipe['net_quantity']??1);
                $subFactor=$netQty>0?$subQty/$netQty:$subQty;
                extractBaseRecipeIngredients((int)$ing['sub_recipe_id'],$subFactor,$map,$visited);
            }
        }
    }
}

// Procesar composición del menú
foreach($composicion as $item){
    $fichaId=(int)$item['ficha_id'];
    $nPax=(int)($item['n_pax']??1);
    $portions=max(1,(int)($item['portions']??1));
    $factor=$nPax/$portions;
    extractIngredients($fichaId,$factor,$ingredientesMap);
}

// Procesar aperitivo de copa si es ficha técnica
if($copa&&$copa['aperitivo_ficha_id']){
    $fichaAp=Database::get('SELECT portions FROM fichas_tecnicas WHERE id=?',[$copa['aperitivo_ficha_id']]);
    $portions=max(1,(int)($fichaAp['portions']??1));
    extractIngredients((int)$copa['aperitivo_ficha_id'],1/$portions,$ingredientesMap);
}

// Ordenar por proveedor y nombre
$ingredientes=array_values($ingredientesMap);
usort($ingredientes,function($a,$b){
    $cmp=strcmp($a['supplier_name']??'',$b['supplier_name']??'');
    return $cmp!==0?$cmp:strcmp($a['name'],$b['name']);
});
foreach($ingredientes as &$i){$i['total_qty']=round($i['total_qty'],3);}

// Agrupar por proveedor para el PDF
$porProveedor=[];
foreach($ingredientes as $ing){
    $sup=$ing['supplier_name']?:'Sin proveedor';
    if(!isset($porProveedor[$sup])){
        $porProveedor[$sup]=['supplier_name'=>$sup,'supplier_logo'=>$ing['supplier_logo']??'','items'=>[]];
    }
    $porProveedor[$sup]['items'][]=$ing;
}

Response::success(['ingredientes'=>$ingredientes,'por_proveedor'=>array_values($porProveedor),'total'=>count($ingredientes)]);
