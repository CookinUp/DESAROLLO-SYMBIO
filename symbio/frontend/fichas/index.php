<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);if($method!=='GET')Auth::requireModule($user,'recipes');
$clientId=(int)$user['clientId'];
$isChef=$user['role']==='chef';
$userRestaurantId=$isChef&&!empty($user['restaurantId'])?(int)$user['restaurantId']:null;

if($method==='GET'){
    $search=getParam('search','');$familyId=getParam('family_id','');$page=max(1,(int)getParam('page',1));$limit=min(100,max(1,(int)getParam('limit',25)));$offset=($page-1)*$limit;
    $where='WHERE br.client_id=? AND br.is_active=1';$params=[$clientId];
    // Chef y Staff: solo recetas base vinculadas a fichas de su restaurante
    $userRole=$user['role']??'';
    $userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;
    // Chef y Staff: solo recetas base vinculadas a fichas de su restaurante
    if(($userRole==='staff'||$userRole==='chef')&&$userRestId>0){
        $where.=' AND (br.id IN (SELECT DISTINCT fbr.base_recipe_id FROM ficha_base_recipes fbr JOIN fichas_tecnicas ft ON fbr.ficha_id=ft.id WHERE ft.restaurant_id=? AND ft.client_id=? AND ft.is_active=1) OR br.id IN (SELECT DISTINCT bri.sub_recipe_id FROM base_recipe_ingredients bri JOIN base_recipe_ingredients bri2 ON bri.base_recipe_id=bri2.base_recipe_id JOIN ficha_base_recipes fbr ON fbr.base_recipe_id=bri2.base_recipe_id JOIN fichas_tecnicas ft ON fbr.ficha_id=ft.id WHERE ft.restaurant_id=? AND ft.client_id=? AND ft.is_active=1 AND bri.sub_recipe_id IS NOT NULL))';
        $params[]=$userRestId;$params[]=$clientId;$params[]=$userRestId;$params[]=$clientId;
    }
    // Chef: sin filtro adicional - ve todas las recetas base del cliente
    if($search){$where.=' AND br.name LIKE ?';$params[]="%$search%";}
    if($familyId){$where.=' AND br.family_id=?';$params[]=$familyId;}
    $recipes=Database::all("SELECT br.id,br.legacy_id,br.name,br.net_quantity,br.net_unit,br.portions,br.total_cost,br.cost_per_portion,br.net_cost_per_unit,br.weighted_waste,br.waste_percent,br.is_converted_to_product,br.is_product,br.is_vegan,br.is_vegetarian,br.family_id,br.partida_id,br.created_at,brf.name as family_name,p.name as partida_name,(SELECT COUNT(*) FROM base_recipe_ingredients bri WHERE bri.base_recipe_id=br.id) as ingredient_count FROM base_recipes br LEFT JOIN base_recipe_families brf ON br.family_id=brf.id LEFT JOIN partidas p ON br.partida_id=p.id $where ORDER BY br.name ASC LIMIT $limit OFFSET $offset",$params);
    $total=Database::get("SELECT COUNT(*) as cnt FROM base_recipes br $where",$params);
    Response::success(['recipes'=>$recipes,'total'=>(int)$total['cnt'],'page'=>$page,'limit'=>$limit]);
}

if($method==='POST'){
    if(!in_array($user['role']??'',['admin','chef_ejecutivo','management','chef']))Response::forbidden('Sin permisos para crear recetas base');
    Auth::blockIfReadOnly();
    if(($user['role']??'')==='staff')Response::forbidden('El rol staff no puede crear recetas base');
    $body=getBody();$name=sanitize($body['name']??'');if(!$name)Response::error('El nombre de la receta es requerido',400);
    Database::run("INSERT INTO base_recipes (client_id,family_id,partida_id,name,description,elaboration,net_quantity,net_unit,portions,weighted_waste,waste_percent,notes,ingredients_text,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",[$clientId,!empty($body['familyId'])?(int)$body['familyId']:null,!empty($body['partidaId'])?(int)$body['partidaId']:null,$name,sanitize($body['description']??''),sanitize($body['procedureText']??''),!empty($body['yieldQuantity'])?(float)$body['yieldQuantity']:null,sanitize($body['yieldUnit']??''),!empty($body['portions'])?(int)$body['portions']:1,!empty($body['wastePercent'])?(float)$body['wastePercent']:0,!empty($body['wastePercent'])?(float)$body['wastePercent']:0,sanitize($body['notes']??''),sanitize($body['ingredientsText']??''),$user['email']]);
    $newId=(int)Database::lastInsertId();
    logActivity($user['id'],$clientId,'create_base_recipe','base_recipe',$newId);
    Response::success(['id'=>$newId],'Receta base creada correctamente',201);
}
Response::error('Metodo no permitido',405);
