<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
if($user['role']!=='superadmin')if($method!=='GET')Auth::requireModule($user,'recipes');
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';

if($method==='GET'){
    $search=getParam('search','');$partidaId=getParam('partida_id','');$restaurantId=getParam('restaurant_id','');
    $page=max(1,(int)getParam('page',1));$limit=min(100,max(1,(int)getParam('limit',25)));$offset=($page-1)*$limit;
    if($isSA){$where='WHERE ft.is_active=1';$params=[];}
    else{$where='WHERE ft.client_id=? AND ft.is_active=1';$params=[$clientId];}
    // Chef y Staff: forzar filtro por su restaurante asignado
    $userRole=$user['role']??'';
    $userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;
    // Chef: puede ver/editar fichas de su restaurante | Staff: solo ver fichas de su restaurante
    if(in_array($userRole,['chef','staff'])&&$userRestId>0){
        $where.=' AND ft.restaurant_id=?';$params[]=$userRestId;
    }
    if($search){$where.=' AND ft.name LIKE ?';$params[]="%$search%";}
    if($partidaId){$where.=' AND ft.partida_id=?';$params[]=$partidaId;}
    if($restaurantId&&!in_array($userRole,['chef','staff'])){$where.=' AND ft.restaurant_id=?';$params[]=$restaurantId;}
    $fichas=Database::all("SELECT ft.id,ft.legacy_id,ft.name,ft.name_en,ft.season,ft.year,ft.portions,ft.ratio_cost_income,ft.total_cost,ft.cost_per_portion,ft.pvp,ft.pvp_with_vat,ft.complexity_points,ft.is_vegan,ft.photo_url,ft.created_at,p.name as partida_name,r.name as restaurant_name,(SELECT COUNT(*) FROM ficha_ingredients fi WHERE fi.ficha_id=ft.id) as ingredient_count,(SELECT COUNT(*) FROM ficha_base_recipes fbr WHERE fbr.ficha_id=ft.id) as base_recipe_count FROM fichas_tecnicas ft LEFT JOIN partidas p ON ft.partida_id=p.id LEFT JOIN restaurants r ON ft.restaurant_id=r.id $where ORDER BY ft.name ASC LIMIT $limit OFFSET $offset",$params);
    $total=Database::get("SELECT COUNT(*) as cnt FROM fichas_tecnicas ft $where",$params);
    Response::success(['fichas'=>$fichas,'total'=>(int)$total['cnt'],'page'=>$page,'limit'=>$limit]);
}
if($method==='POST'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    if(($user['role']??'')==='staff')Response::forbidden('El rol staff no puede crear fichas técnicas');
    $body=getBody();$name=sanitize($body['name']??'');if(!$name)Response::error('El nombre del plato es requerido',400);
    Database::beginTransaction();
    try{
        Database::run("INSERT INTO fichas_tecnicas (client_id,restaurant_id,partida_id,name,name_en,season,year,portions,composition,elaboration,vajilla,temp_service,ratio_cost_income,non_food_cost,complexity_points,is_vegan,no_official_allergens,notes,vat_rate,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",[$clientId,!empty($body['restaurantId'])?(int)$body['restaurantId']:null,!empty($body['partidaId'])?(int)$body['partidaId']:null,$name,sanitize($body['nameEn']??''),sanitize($body['season']??''),!empty($body['year'])?(int)$body['year']:null,!empty($body['portions'])?(int)$body['portions']:1,sanitize($body['composition']??''),sanitize($body['elaboration']??''),sanitize($body['vajilla']??''),sanitize($body['tempService']??''),$body['ratioCostIncome']??0,$body['nonFoodCost']??0,!empty($body['complexityPoints'])?(int)$body['complexityPoints']:1,isset($body['isVegan'])?(int)$body['isVegan']:0,isset($body['noOfficialAllergens'])?(int)$body['noOfficialAllergens']:0,sanitize($body['notes']??''),$body['vatRate']??10,$user['email']]);
        $newId=(int)Database::lastInsertId();
        Database::commit();
        logActivity($user['id'],$clientId,'create_ficha','ficha_tecnica',$newId);
        Response::success(['id'=>$newId],'Ficha técnica creada correctamente',201);
    }catch(Throwable $e){Database::rollback();Response::error('Error al crear ficha: '.$e->getMessage(),500);}
}
Response::error('Metodo no permitido',405);
