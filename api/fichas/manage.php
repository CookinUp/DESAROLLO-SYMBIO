<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
if($user['role']!=='superadmin')if($method!=='GET')Auth::requireModule($user,'recipes');
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de ficha requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';

function getFullFicha(int $id, int $clientId, bool $isSA): ?array {
    $recipe=$isSA
        ?Database::get("SELECT ft.*,p.name as partida_name,r.name as restaurant_name FROM fichas_tecnicas ft LEFT JOIN partidas p ON ft.partida_id=p.id LEFT JOIN restaurants r ON ft.restaurant_id=r.id WHERE ft.id=? AND ft.is_active=1",[$id])
        :Database::get("SELECT ft.*,p.name as partida_name,r.name as restaurant_name FROM fichas_tecnicas ft LEFT JOIN partidas p ON ft.partida_id=p.id LEFT JOIN restaurants r ON ft.restaurant_id=r.id WHERE ft.id=? AND ft.client_id=? AND ft.is_active=1",[$id,$clientId]);
    if(!$recipe)return null;
    $recipe['ingredients']=Database::all("SELECT fi.*,COALESCE(p.name,br.name) as ingredient_name,COALESCE(p.unit,br.net_unit) as ingredient_unit,COALESCE(p.real_unit_cost,br.net_cost_per_unit) as current_unit_cost FROM ficha_ingredients fi LEFT JOIN products p ON fi.product_id=p.id LEFT JOIN base_recipes br ON fi.sub_recipe_id=br.id WHERE fi.ficha_id=? ORDER BY fi.sort_order",[$id]);
    $recipe['base_recipes']=Database::all("SELECT fbr.*,br.name as recipe_name,br.net_unit,br.net_cost_per_unit,br.total_cost FROM ficha_base_recipes fbr LEFT JOIN base_recipes br ON fbr.base_recipe_id=br.id WHERE fbr.ficha_id=? ORDER BY fbr.sort_order",[$id]);
    $recipe['mise_en_place']=Database::all("SELECT * FROM ficha_mise_en_place WHERE ficha_id=? ORDER BY sort_order",[$id]);
    $recipe['appcc']=Database::all("SELECT * FROM ficha_appcc WHERE ficha_id=? ORDER BY sort_order",[$id]);
    // Alérgenos desde ingredientes directos del escandallo
    $allergens=[];$seen=[];
    foreach($recipe['ingredients'] as $ing){
        if(!$ing['product_id'])continue;
        $pas=Database::all("SELECT pa.allergen_id,pa.contains,pa.traces,pa.may_contain,a.name as allergen_name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$ing['product_id']]);
        foreach($pas as $pa){$aid=$pa['allergen_id'];if(!isset($seen[$aid])){$seen[$aid]=$pa;$seen[$aid]['contains']=0;$seen[$aid]['traces']=0;$seen[$aid]['may_contain']=0;}if($pa['contains'])$seen[$aid]['contains']=1;elseif($pa['traces']&&!$seen[$aid]['contains'])$seen[$aid]['traces']=1;elseif($pa['may_contain']&&!$seen[$aid]['contains']&&!$seen[$aid]['traces'])$seen[$aid]['may_contain']=1;}
    }
    // Alérgenos desde subrecetas base del escandallo (ficha_ingredients con sub_recipe_id)
    foreach($recipe['ingredients'] as $ing){
        if(!$ing['sub_recipe_id'])continue;
        // Obtener ingredientes de la subreceta base
        $subIngs=Database::all("SELECT bri.product_id FROM base_recipe_ingredients bri WHERE bri.base_recipe_id=? AND bri.product_id IS NOT NULL",[$ing['sub_recipe_id']]);
        foreach($subIngs as $subIng){
            $pas=Database::all("SELECT pa.allergen_id,pa.contains,pa.traces,pa.may_contain,a.name as allergen_name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$subIng['product_id']]);
            foreach($pas as $pa){$aid=$pa['allergen_id'];if(!isset($seen[$aid])){$seen[$aid]=$pa;$seen[$aid]['contains']=0;$seen[$aid]['traces']=0;$seen[$aid]['may_contain']=0;}if($pa['contains'])$seen[$aid]['contains']=1;elseif($pa['traces']&&!$seen[$aid]['contains'])$seen[$aid]['traces']=1;elseif($pa['may_contain']&&!$seen[$aid]['contains']&&!$seen[$aid]['traces'])$seen[$aid]['may_contain']=1;}
        }
    }
    // Alérgenos desde subrecetas base vinculadas (ficha_base_recipes)
    foreach($recipe['base_recipes'] as $fbr){
        if(empty($fbr['base_recipe_id']))continue;
        $subIngs=Database::all("SELECT bri.product_id FROM base_recipe_ingredients bri WHERE bri.base_recipe_id=? AND bri.product_id IS NOT NULL",[$fbr['base_recipe_id']]);
        foreach($subIngs as $subIng){
            $pas=Database::all("SELECT pa.allergen_id,pa.contains,pa.traces,pa.may_contain,a.name as allergen_name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$subIng['product_id']]);
            foreach($pas as $pa){$aid=$pa['allergen_id'];if(!isset($seen[$aid])){$seen[$aid]=$pa;$seen[$aid]['contains']=0;$seen[$aid]['traces']=0;$seen[$aid]['may_contain']=0;}if($pa['contains'])$seen[$aid]['contains']=1;elseif($pa['traces']&&!$seen[$aid]['contains'])$seen[$aid]['traces']=1;elseif($pa['may_contain']&&!$seen[$aid]['contains']&&!$seen[$aid]['traces'])$seen[$aid]['may_contain']=1;}
        }
    }
    $recipe['allergens']=array_values($seen);

    // ── Sincronización de costes de subrecetas antes del return ──────────────
    // Si el coste actual de una subreceta (net_cost_per_unit) difiere del
    // unit_cost guardado en ficha_ingredients, actualizamos en BD y en memoria
    // para que el frontend siempre muestre el coste real sin necesidad de guardar.
    foreach($recipe['ingredients'] as &$ing){
        if(empty($ing['sub_recipe_id']))continue;
        $currentCost=(float)($ing['current_unit_cost']??0);
        $savedCost=(float)($ing['unit_cost']??0);
        if($currentCost>0 && abs($currentCost-$savedCost)>0.0001){
            $newLineCost=round($currentCost*(float)($ing['quantity']??0),4);
            Database::run("UPDATE ficha_ingredients SET unit_cost=?,line_cost=? WHERE id=?",
                [$currentCost,$newLineCost,$ing['id']]);
            $ing['unit_cost']=$currentCost;
            $ing['line_cost']=$newLineCost;
        }
    }
    unset($ing);

    return $recipe;
}

if($method==='GET'){
    $recipe=getFullFicha($id,$clientId,$isSA);
    if(!$recipe)Response::notFound('Ficha no encontrada');
    // Chef y Staff: solo pueden ver fichas de su restaurante
    $userRole=$user['role']??'';
    $userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;
    if(in_array($userRole,['chef','staff'])&&$userRestId>0&&(int)($recipe['restaurant_id']??0)!==$userRestId){
        Response::notFound('Ficha no encontrada');
    }
    Response::success(['ficha'=>$recipe]);
}

if($method==='PUT'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    if(($user['role']??'')==='staff')Response::forbidden('El rol staff no puede editar fichas técnicas');
    $recipe=$isSA?Database::get('SELECT * FROM fichas_tecnicas WHERE id=? AND is_active=1',[$id]):Database::get('SELECT * FROM fichas_tecnicas WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$recipe)Response::notFound('Ficha no encontrada');
    // Chef: solo puede editar fichas de su restaurante
    $userRole2=$user['role']??'';$userRestId2=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;
    if($userRole2==='chef'&&$userRestId2>0&&(int)($recipe['restaurant_id']??0)!==$userRestId2)Response::forbidden('Solo puedes editar fichas de tu restaurante');
    $body=getBody();
    Database::beginTransaction();
    try{
        Database::run("UPDATE fichas_tecnicas SET restaurant_id=?,partida_id=?,name=?,name_en=?,season=?,year=?,portions=?,composition=?,elaboration=?,vajilla=?,temp_service=?,ratio_cost_income=?,non_food_cost=?,complexity_points=?,is_vegan=?,is_vegetarian=?,no_official_allergens=?,notes=?,vat_rate=?,pvp_deseado=?,updated_at=NOW() WHERE id=?",[!empty($body['restaurantId'])?(int)$body['restaurantId']:null,!empty($body['partidaId'])?(int)$body['partidaId']:null,(string)($body['name']??$recipe['name']??''),(string)($body['nameEn']??$recipe['name_en']??''),(string)($body['season']??$recipe['season']??''),!empty($body['year'])?(int)$body['year']:$recipe['year'],!empty($body['portions'])?(int)$body['portions']:$recipe['portions'],(string)($body['composition']??$recipe['composition']??''),(string)($body['elaboration']??$recipe['elaboration']??''),(string)($body['vajilla']??$recipe['vajilla']??''),(string)($body['tempService']??$recipe['temp_service']??''),$body['ratioCostIncome']??$recipe['ratio_cost_income'],$body['nonFoodCost']??$recipe['non_food_cost'],!empty($body['complexityPoints'])?(int)$body['complexityPoints']:$recipe['complexity_points'],isset($body['isVegan'])?(int)$body['isVegan']:$recipe['is_vegan'],isset($body['isVegetarian'])?(int)$body['isVegetarian']:$recipe['is_vegetarian'],isset($body['noOfficialAllergens'])?(int)$body['noOfficialAllergens']:$recipe['no_official_allergens'],(string)($body['notes']??$recipe['notes']??''),$body['vatRate']??$recipe['vat_rate'],isset($body['pvpDeseado'])?round((float)$body['pvpDeseado'],2):$recipe['pvp_deseado'],$id]);
        // Ingredientes
        if(isset($body['ingredients'])&&is_array($body['ingredients'])){
            Database::run('DELETE FROM ficha_ingredients WHERE ficha_id=?',[$id]);
            foreach($body['ingredients'] as $i=>$ing){
                Database::run("INSERT INTO ficha_ingredients (ficha_id,product_id,sub_recipe_id,quantity,unit,unit_cost,line_cost,waste_percent,sort_order) VALUES (?,?,?,?,?,?,?,?,?)",[$id,!empty($ing['productId'])?(int)$ing['productId']:null,!empty($ing['subRecipeId'])?(int)$ing['subRecipeId']:null,$ing['quantity']??0,(string)($ing['unit']??''),$ing['unitCost']??0,$ing['lineCost']??0,$ing['wastePercent']??0,$i+1]);
            }
        }
        // Subrecetas base
        if(isset($body['baseRecipes'])&&is_array($body['baseRecipes'])){
            Database::run('DELETE FROM ficha_base_recipes WHERE ficha_id=?',[$id]);
            foreach($body['baseRecipes'] as $i=>$br){
                if(!empty($br['baseRecipeId']))Database::run("INSERT INTO ficha_base_recipes (ficha_id,base_recipe_id,sort_order) VALUES (?,?,?)",[$id,(int)$br['baseRecipeId'],$i+1]);
            }
        }
        // Mise en place
        if(isset($body['miseEnPlace'])&&is_array($body['miseEnPlace'])){
            Database::run('DELETE FROM ficha_mise_en_place WHERE ficha_id=?',[$id]);
            foreach($body['miseEnPlace'] as $i=>$m){
                Database::run("INSERT INTO ficha_mise_en_place (ficha_id,tipo,elaboration,conservation,observations,sort_order) VALUES (?,?,?,?,?,?)",[$id,sanitize($m['tipo']??'preparacion'),(string)($m['elaboration']??''),(string)($m['conservation']??''),(string)($m['observations']??''),$i+1]);
            }
        }
        // APPCC
        if(isset($body['appcc'])&&is_array($body['appcc'])){
            Database::run('DELETE FROM ficha_appcc WHERE ficha_id=?',[$id]);
            foreach($body['appcc'] as $i=>$a){
                Database::run("INSERT INTO ficha_appcc (ficha_id,elaboration_name,step,temperature,table_color,is_critical,time_spec,corrective_measures,sort_order) VALUES (?,?,?,?,?,?,?,?,?)",[$id,(string)($a['elaborationName']??''),(string)($a['step']??''),(string)($a['temperature']??''),(string)($a['tableColor']??''),isset($a['isCritical'])?(int)$a['isCritical']:0,(string)($a['timeSpec']??''),(string)($a['correctiveMeasures']??''),$i+1]);
            }
        }
        // Recalcular costes
        $ings=Database::all("SELECT fi.*,COALESCE(p.real_unit_cost,br.net_cost_per_unit) as uc FROM ficha_ingredients fi LEFT JOIN products p ON fi.product_id=p.id LEFT JOIN base_recipes br ON fi.sub_recipe_id=br.id WHERE fi.ficha_id=?",[$id]);
        $totalCost=0;
        foreach($ings as $ing){
            $qty=(float)($ing['quantity']??0);
            $waste=(float)($ing['waste_percent']??0);
            $uc=(float)($ing['uc']??$ing['unit_cost']??0);
            $gross=$waste>0?$qty/(1-$waste/100):$qty;
            $lineCost=round($gross*$uc,4);
            $totalCost+=$lineCost;
            // Sincronizar unit_cost y line_cost en ficha_ingredients
            if(!empty($ing['id'])){
                Database::run("UPDATE ficha_ingredients SET unit_cost=?,line_cost=? WHERE id=?",[$uc,$lineCost,$ing['id']]);
            }
        }
        $nonFood=(float)($body['nonFoodCost']??$recipe['non_food_cost']??0);$totalCost+=$nonFood;
        $portions=max(1,(int)($body['portions']??$recipe['portions']??1));
        $costPerPortion=round($totalCost/$portions,4);
        $ratio=(float)($body['ratioCostIncome']??$recipe['ratio_cost_income']??0);
        $pvp=$ratio>0?round($costPerPortion/($ratio/100),2):0;
        $vatRate=(float)($body['vatRate']??$recipe['vat_rate']??10);
        $pvpVat=round($pvp*(1+$vatRate/100),2);
        $grossMargin=round($pvp-$costPerPortion,2);
        Database::run("UPDATE fichas_tecnicas SET total_cost=?,cost_per_portion=?,pvp=?,pvp_with_vat=?,gross_margin=?,updated_at=NOW() WHERE id=?",[$totalCost,$costPerPortion,$pvp,$pvpVat,$grossMargin,$id]);
        Database::commit();
        logActivity($user['id'],$clientId,'update_ficha','ficha_tecnica',$id);
        // Registrar historial de costes si cambió el coste
        $costoAnterior=(float)($recipe['cost_per_portion']??0);
        $pvpAnterior=(float)($recipe['pvp']??0);
        $pvpDeseadoAnterior=(float)($recipe['pvp_deseado']??0);
        // fc_anterior = food cost REAL anterior = coste_pax_anterior / pvp_real_anterior * 100
        $pvpRealAnterior=$pvpDeseadoAnterior>0?$pvpDeseadoAnterior:$pvpAnterior;
        $fcAnterior=$pvpRealAnterior>0?round($costoAnterior/$pvpRealAnterior*100,2):(float)($recipe['ratio_cost_income']??0);
        $costoNuevo=round($costPerPortion,4);
        $pvpDeseadoNuevo=isset($body['pvpDeseado'])?round((float)$body['pvpDeseado'],2):(float)($recipe['pvp_deseado']??0);
        $pvpNuevo=$pvp;
        // fc_nuevo = food cost REAL = coste_pax / pvp_real * 100
        $pvpReal=$pvpDeseadoNuevo>0?$pvpDeseadoNuevo:$pvpNuevo;
        $fcNuevo=$pvpReal>0?round($costoNuevo/$pvpReal*100,2):$ratio;
        $hayCambio=abs($costoNuevo-$costoAnterior)>0.001||abs($pvpNuevo-$pvpAnterior)>0.001||abs($pvpDeseadoNuevo-$pvpDeseadoAnterior)>0.001;
        if($hayCambio){
            try{
                $hasHistTable=false;
                try{Database::get('SELECT id FROM ficha_cost_history LIMIT 1');$hasHistTable=true;}catch(Exception $e){}
                if($hasHistTable){
                    Database::run("INSERT INTO ficha_cost_history (ficha_id,client_id,fecha,coste_anterior,coste_nuevo,pvp_anterior,pvp_nuevo,pvp_deseado_anterior,pvp_deseado_nuevo,fc_anterior,fc_nuevo,usuario) VALUES (?,?,CURDATE(),?,?,?,?,?,?,?,?,?)",
                        [$id,$clientId,$costoAnterior,$costoNuevo,$pvpAnterior,$pvpNuevo,$pvpDeseadoAnterior,$pvpDeseadoNuevo,$fcAnterior,$fcNuevo,$user['email']??'']);
                }
            }catch(Exception $e){}
        }
        Response::success(['totalCost'=>round($totalCost,2),'costPerPortion'=>round($costPerPortion,2),'pvp'=>$pvp,'pvpWithVat'=>$pvpVat,'grossMargin'=>$grossMargin],'Ficha actualizada correctamente');
    }catch(Throwable $e){Database::rollback();Response::error('Error al actualizar: '.$e->getMessage(),500);}
}

if($method==='DELETE'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    if(($user['role']??'')==='staff')Response::forbidden('El rol staff no puede eliminar fichas técnicas');
    $recipe=$isSA?Database::get('SELECT * FROM fichas_tecnicas WHERE id=? AND is_active=1',[$id]):Database::get('SELECT * FROM fichas_tecnicas WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
    if(!$recipe)Response::notFound('Ficha no encontrada');
    // Borrado físico para optimizar BD
    Database::run('DELETE FROM fichas_tecnicas WHERE id=?',[$id]);
    Response::success([],'Ficha eliminada correctamente');
}
Response::error('Metodo no permitido',405);
