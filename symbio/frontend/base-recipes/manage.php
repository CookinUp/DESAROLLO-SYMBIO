<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();
$isSA=$user['role']==='superadmin';
if(!$isSA){Auth::requireActiveLicense($user);if($method!=='GET')Auth::requireModule($user,'recipes');}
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
    Auth::requireAdmin();Auth::blockIfReadOnly();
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
    Database::run("UPDATE base_recipes SET family_id=?,partida_id=?,name=?,description=?,elaboration=?,net_quantity=?,net_unit=?,portions=?,weighted_waste=?,waste_percent=?,notes=?,ingredients_text=?,fecha_creacion=?,updated_at=NOW() WHERE id=?",[$familyId,$partidaId,$name,$description,$elaboration,$yieldQuantity,$yieldUnit,$portions,$wastePercent,$wastePercent,$notes,$ingredientsText,!empty($body['fechaCreacion'])?$body['fechaCreacion']:($recipe['fecha_creacion']??date('Y-m-d')),$id]);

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

    logActivity($user['id'],$clientId,'update_base_recipe','base_recipe',$id);
    Response::success([],'Receta actualizada correctamente');
}

if($method==='DELETE'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    if(($user['role']??'')==='staff')Response::forbidden('El rol staff no puede modificar recetas base');
    $recipe=Database::get('SELECT * FROM base_recipes WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$recipe)Response::notFound('Receta no encontrada');
    Database::run('UPDATE base_recipes SET is_active=0,updated_at=NOW() WHERE id=?',[$id]);
    Response::success([],'Receta eliminada correctamente');
}
Response::error('Metodo no permitido',405);
