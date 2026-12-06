<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();
$isSA=$user['role']==='superadmin';
if(!$isSA){Auth::requireActiveLicense($user);if($method!=='GET'){if(!in_array($user['role'],['admin','chef_ejecutivo','management','chef']))Response::forbidden('Sin permisos');}}
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de receta requerido',400);
$clientId=(int)($user['clientId']??$user['client_id']??0);

if($method==='GET'){
    $recipe=$isSA
        ?Database::get("SELECT br.*,brf.name as family_name,p.name as partida_name FROM base_recipes br LEFT JOIN base_recipe_families brf ON br.family_id=brf.id LEFT JOIN partidas p ON br.partida_id=p.id WHERE br.id=? AND br.is_active=1",[$id])
        :Database::get("SELECT br.*,brf.name as family_name,p.name as partida_name FROM base_recipes br LEFT JOIN base_recipe_families brf ON br.family_id=brf.id LEFT JOIN partidas p ON br.partida_id=p.id WHERE br.id=? AND br.client_id=? AND br.is_active=1",[$id,$clientId]);
    if(!$recipe)Response::notFound('Receta no encontrada');
    $userRole=$user['role']??'';$userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;
    // Staff: solo puede ver recetas vinculadas a fichas de su restaurante
    // Chef: puede ver todas las recetas base del cliente
    if($userRole==='staff'&&$userRestId>0){
        $linked=Database::get('SELECT COUNT(*) as cnt FROM ficha_base_recipes fbr JOIN fichas_tecnicas ft ON fbr.ficha_id=ft.id WHERE fbr.base_recipe_id=? AND ft.restaurant_id=? AND ft.client_id=? AND ft.is_active=1',[$id,$userRestId,$clientId]);
        if((int)($linked['cnt']??0)===0)Response::notFound('Receta no encontrada');
    }
    $ingredients=Database::all("SELECT bri.*,COALESCE(p.name,br2.name) as ingredient_name,COALESCE(p.unit,br2.net_unit) as ingredient_unit,COALESCE(p.real_unit_cost,br2.net_cost_per_unit,0) as unit_cost FROM base_recipe_ingredients bri LEFT JOIN products p ON bri.product_id=p.id LEFT JOIN base_recipes br2 ON bri.sub_recipe_id=br2.id WHERE bri.base_recipe_id=? ORDER BY bri.sort_order",[$id]);
    $appcc=Database::all("SELECT * FROM base_recipe_appcc WHERE base_recipe_id=? ORDER BY sort_order",[$id]);
    Response::success(['recipe'=>$recipe,'ingredients'=>$ingredients,'appcc'=>$appcc]);
}

if($method==='PUT'){
    if(!in_array($user['role'],['admin','chef_ejecutivo','management','chef']))Response::forbidden('Sin permisos');Auth::blockIfReadOnly();
    if(($user['role']??'')==='staff')Response::forbidden('El rol staff no puede modificar recetas base');
    $recipe=Database::get('SELECT * FROM base_recipes WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$recipe)Response::notFound('Receta no encontrada');
    $body=getBody();

    // Usar valor del body si existe y no es null; si no, mantener el valor actual de la BD
    $name=!empty($body['name'])?sanitize($body['name']):$recipe['name'];
    $familyId=array_key_exists('familyId',$body)&&$body['familyId']!==''?(int)$body['familyId']:$recipe['family_id'];
    $partidaId=array_key_exists('partidaId',$body)&&$body['partidaId']!==''?(int)$body['partidaId']:$recipe['partida_id'];
    // Elaboración: usar el valor del body si viene, si no mantener el de la BD
    $elaboration=array_key_exists('procedureText',$body)?($body['procedureText']??$recipe['elaboration']):$recipe['elaboration'];
    $description=array_key_exists('description',$body)?($body['description']??$recipe['description']):$recipe['description'];
    $yieldQuantity=array_key_exists('yieldQuantity',$body)&&$body['yieldQuantity']!==''?(float)$body['yieldQuantity']:$recipe['net_quantity'];
    $yieldUnit=array_key_exists('yieldUnit',$body)&&$body['yieldUnit']!==''?sanitize($body['yieldUnit']):$recipe['net_unit'];
    $portions=array_key_exists('portions',$body)&&$body['portions']!==''?(int)$body['portions']:($recipe['portions']??1);
    $wastePercent=array_key_exists('wastePercent',$body)&&$body['wastePercent']!==''?(float)$body['wastePercent']:($recipe['waste_percent']??$recipe['weighted_waste']??0);
    $notes=array_key_exists('notes',$body)?($body['notes']??$recipe['notes']):$recipe['notes'];

    $ingredientsText=array_key_exists('ingredientsText',$body)?($body['ingredientsText']??$recipe['ingredients_text']):$recipe['ingredients_text'];
    Database::run("UPDATE base_recipes SET family_id=?,partida_id=?,name=?,description=?,elaboration=?,net_quantity=?,net_unit=?,portions=?,weighted_waste=?,waste_percent=?,notes=?,ingredients_text=?,is_vegan=?,is_vegetarian=?,fecha_creacion=?,updated_at=NOW() WHERE id=?",[$familyId,$partidaId,$name,$description,$elaboration,$yieldQuantity,$yieldUnit,$portions,$wastePercent,$wastePercent,$notes,$ingredientsText,isset($body['isVegan'])?(int)$body['isVegan']:($recipe['is_vegan']??0),isset($body['isVegetarian'])?(int)$body['isVegetarian']:($recipe['is_vegetarian']??0),!empty($body['fechaCreacion'])?$body['fechaCreacion']:($recipe['fecha_creacion']??date('Y-m-d')),$id]);

    // Actualizar ingredientes solo si se envían
    if(isset($body['ingredients'])&&is_array($body['ingredients'])){
        Database::run('DELETE FROM base_recipe_ingredients WHERE base_recipe_id=?',[$id]);
        foreach($body['ingredients'] as $i=>$ing){
            if(!empty($ing['productId'])||!empty($ing['subRecipeId'])){
                $qty=(float)($ing['quantity']??0);
                $waste=(float)($ing['wastePercent']??0);
                $unitCost=0;
                if(!empty($ing['productId'])){$p=Database::get('SELECT real_unit_cost FROM products WHERE id=?',[(int)$ing['productId']]);$unitCost=(float)($p['real_unit_cost']??0);}
                $grossQty=$waste>0?$qty/(1-$waste/100):$qty;$cost=round($grossQty*$unitCost,4);
                Database::run("INSERT INTO base_recipe_ingredients (base_recipe_id,product_id,sub_recipe_id,quantity,unit,unit_price,cost,waste_percent,sort_order) VALUES (?,?,?,?,?,?,?,?,?)",[$id,!empty($ing['productId'])?(int)$ing['productId']:null,!empty($ing['subRecipeId'])?(int)$ing['subRecipeId']:null,$qty,sanitize($ing['unit']??''),$unitCost,$cost,$waste,$i+1]);
            }
        }
    }

    // Actualizar APPCC solo si se envían
    if(isset($body['appcc'])&&is_array($body['appcc'])){
        Database::run('DELETE FROM base_recipe_appcc WHERE base_recipe_id=?',[$id]);
        foreach($body['appcc'] as $i=>$a){
            Database::run("INSERT INTO base_recipe_appcc (base_recipe_id,ingredient_name,step,temperature,time_spec,is_critical,sort_order) VALUES (?,?,?,?,?,?,?)",[$id,sanitize($a['ingredientName']??''),sanitize($a['description']??$a['step']??''),$a['temperature']??null,sanitize($a['timeSpec']??''),!empty($a['isCritical'])?1:0,$i+1]);
        }
    }

    // ── RECALCULAR net_cost_per_unit de esta receta base ──────────────────────
    $ings2=Database::all("SELECT bri.*,COALESCE(p.real_unit_cost,br2.net_cost_per_unit,0) as uc FROM base_recipe_ingredients bri LEFT JOIN products p ON bri.product_id=p.id LEFT JOIN base_recipes br2 ON bri.sub_recipe_id=br2.id WHERE bri.base_recipe_id=?",[$id]);
    $totalCostBase=0;
    foreach($ings2 as $ing2){
        $qty2=(float)($ing2['quantity']??0);
        $waste2=(float)($ing2['waste_percent']??0);
        $uc2=(float)($ing2['uc']??0);
        $gross2=$waste2>0?$qty2/(1-$waste2/100):$qty2;
        $totalCostBase+=round($gross2*$uc2,4);
    }
    $yieldQty2=(float)($yieldQuantity>0?$yieldQuantity:1);
    $netCostPerUnit2=$yieldQty2>0?round($totalCostBase/$yieldQty2,4):0;
    Database::run("UPDATE base_recipes SET total_cost=?,net_cost_per_unit=? WHERE id=?",[$totalCostBase,$netCostPerUnit2,$id]);

    // ── PROPAGAR EN CASCADA A FICHAS TÉCNICAS que usan esta receta base ────────
    $fichasAfectadas=Database::all("SELECT DISTINCT fbr.ficha_id FROM ficha_base_recipes fbr WHERE fbr.base_recipe_id=?",[$id]);
    foreach($fichasAfectadas as $fichaRow){
        $fichaId=(int)$fichaRow['ficha_id'];
        // Recalcular coste total de la ficha
        $fichaIngs=Database::all("SELECT fi.*,COALESCE(p.real_unit_cost,br.net_cost_per_unit,0) as uc FROM ficha_ingredients fi LEFT JOIN products p ON fi.product_id=p.id LEFT JOIN base_recipes br ON fi.sub_recipe_id=br.id WHERE fi.ficha_id=?",[$fichaId]);
        $totalFicha=0;
        foreach($fichaIngs as $fi){
            $qf=(float)($fi['quantity']??0);$wf=(float)($fi['waste_percent']??0);$ucf=(float)($fi['uc']??$fi['unit_cost']??0);
            $gf=$wf>0?$qf/(1-$wf/100):$qf;$totalFicha+=round($gf*$ucf,4);
        }
        // Sumar subrecetas base vinculadas
        $fichaSubrecetas=Database::all("SELECT fbr2.*,br3.net_cost_per_unit,br3.net_quantity FROM ficha_base_recipes fbr2 LEFT JOIN base_recipes br3 ON fbr2.base_recipe_id=br3.id WHERE fbr2.ficha_id=?",[$fichaId]);
        foreach($fichaSubrecetas as $fsr){
            $costeSub=(float)($fsr['net_cost_per_unit']??0);
            $totalFicha+=round($costeSub,4);
        }
        $fichaData=Database::get("SELECT portions,ratio_cost_income,non_food_cost,pvp_deseado,vat_rate FROM fichas_tecnicas WHERE id=?",[$fichaId]);
        $portions2=(int)($fichaData['portions']??1);if($portions2<1)$portions2=1;
        $nonFood=(float)($fichaData['non_food_cost']??0);
        $totalFicha+=$nonFood;
        $costPortion=round($totalFicha/$portions2,4);
        $ratio=(float)($fichaData['ratio_cost_income']??25);if($ratio<=0)$ratio=25;
        $pvp=round($costPortion/($ratio/100),2);
        $vatRate=(float)($fichaData['vat_rate']??10);
        $pvpVat=round($pvp*(1+$vatRate/100),2);
        $grossMargin=round($pvp-$costPortion,2);
        Database::run("UPDATE fichas_tecnicas SET total_cost=?,cost_per_portion=?,pvp=?,pvp_with_vat=?,gross_margin=?,updated_at=NOW() WHERE id=?",[$totalFicha,$costPortion,$pvp,$pvpVat,$grossMargin,$fichaId]);
    }

    logActivity($user['id'],$clientId,'update_base_recipe','base_recipe',$id);
    Response::success([],'Receta actualizada correctamente');
}

if($method==='DELETE'){
    if(!in_array($user['role'],['admin','chef_ejecutivo','management','chef']))Response::forbidden('Sin permisos');Auth::blockIfReadOnly();
    if(($user['role']??'')==='staff')Response::forbidden('El rol staff no puede modificar recetas base');
    $recipe=Database::get('SELECT * FROM base_recipes WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$recipe)Response::notFound('Receta no encontrada');
    // Borrado físico para optimizar BD
    Database::run('DELETE FROM base_recipes WHERE id=?',[$id]);
    Response::success([],'Receta eliminada correctamente');
}
Response::error('Metodo no permitido',405);
