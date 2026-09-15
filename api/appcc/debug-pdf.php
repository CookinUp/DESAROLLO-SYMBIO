<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=urldecode(getParam('token',''));
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??0);
$type=getParam('type','ficha');
$id=(int)($_GET['id']??831);

$result=['step'=>'init','type'=>$type,'id'=>$id,'clientId'=>$clientId];

try {
    // PASO 1: Entidad
    if($type==='recipe'){
        $entity=Database::get("SELECT br.*,brf.name as family_name FROM base_recipes br LEFT JOIN base_recipe_families brf ON br.family_id=brf.id WHERE br.id=? AND br.client_id=? AND br.is_active=1",[$id,$clientId]);
        $table='base_recipe_appcc_v2';$fk='base_recipe_id';
    }else{
        $entity=Database::get("SELECT ft.*,p.name as partida_name FROM fichas_tecnicas ft LEFT JOIN partidas p ON ft.partida_id=p.id WHERE ft.id=? AND ft.client_id=? AND ft.is_active=1",[$id,$clientId]);
        $table='ficha_appcc_v2';$fk='ficha_id';
    }
    $result['step']='entity';
    $result['entity']=$entity?$entity['name']:'NOT FOUND';
    if(!$entity){header('Content-Type: application/json');echo json_encode($result);exit;}

    // PASO 2: Fases
    $fases=Database::all("SELECT * FROM $table WHERE $fk=? ORDER BY orden",[$id]);
    $result['step']='fases';
    $result['fases_count']=count($fases);
    if(empty($fases)){header('Content-Type: application/json');echo json_encode($result);exit;}

    // PASO 3: superadmin_empresa
    try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;$result['emp_error']=$e->getMessage();}
    $result['step']='emp';

    // PASO 4: adminUser
    try{
        $adminUser=Database::get("SELECT u.first_name,u.last_name,u.avatar_url,c.company_name as client_company,c.logo_url as client_logo FROM users u LEFT JOIN clients c ON u.client_id=c.id WHERE u.client_id=? AND u.role='admin' LIMIT 1",[$clientId]);
        $result['adminUser']=$adminUser?['company'=>$adminUser['client_company'],'logo'=>$adminUser['client_logo']]:'NULL';
    }catch(Exception $e){$result['adminUser_error']=$e->getMessage();}
    $result['step']='adminUser';

    // PASO 5: restaurante + business_client
    try{
        if($type==='recipe'){
            $rest=Database::get("SELECT r.name,r.logo_url,NULL as bc_logo FROM restaurants r WHERE r.client_id=? AND r.is_active=1 ORDER BY r.id LIMIT 1",[$clientId]);
        }else{
            $rest=Database::get("SELECT r.name,r.logo_url,bc.logo_url as bc_logo FROM fichas_tecnicas ft JOIN restaurants r ON ft.restaurant_id=r.id LEFT JOIN business_clients bc ON r.business_client_id=bc.id WHERE ft.id=? LIMIT 1",[$id]);
            if(!$rest)$rest=Database::get("SELECT r.name,r.logo_url,NULL as bc_logo FROM restaurants r WHERE r.client_id=? AND r.is_active=1 ORDER BY r.id LIMIT 1",[$clientId]);
        }
        $result['rest']=$rest?['name'=>$rest['name'],'logo'=>$rest['logo_url'],'bc_logo'=>$rest['bc_logo']]:'NULL';
    }catch(Exception $e){$result['rest_error']=$e->getMessage();}
    $result['step']='rest';

    // PASO 6: Alérgenos
    $allergensSeen=[];
    $addAllergen=function($productId) use(&$allergensSeen){
        if(!$productId)return;
        try{
            $pas=Database::all("SELECT pa.allergen_id,pa.contains,pa.traces,pa.may_contain,a.name as allergen_name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$productId]);
            foreach($pas as $pa){
                $aid=$pa['allergen_id'];
                if(!isset($allergensSeen[$aid])){$allergensSeen[$aid]=['allergen_name'=>$pa['allergen_name'],'icon_file'=>$pa['icon_file']??'','contains'=>0,'traces'=>0,'may_contain'=>0];}
                if($pa['contains'])$allergensSeen[$aid]['contains']=1;
                elseif($pa['traces']&&!$allergensSeen[$aid]['contains'])$allergensSeen[$aid]['traces']=1;
                elseif($pa['may_contain']&&!$allergensSeen[$aid]['contains']&&!$allergensSeen[$aid]['traces'])$allergensSeen[$aid]['may_contain']=1;
            }
        }catch(Exception $e){/* ignorar */}
    };
    
    if($type==='recipe'){
        $ings=Database::all("SELECT product_id,sub_recipe_id FROM base_recipe_ingredients WHERE base_recipe_id=?",[$id]);
        foreach($ings as $ing){$addAllergen($ing['product_id']);}
    }else{
        $ings=Database::all("SELECT product_id,sub_recipe_id FROM ficha_ingredients WHERE ficha_id=?",[$id]);
        foreach($ings as $ing){$addAllergen($ing['product_id']);}
        $fbrs=Database::all("SELECT base_recipe_id FROM ficha_base_recipes WHERE ficha_id=?",[$id]);
        foreach($fbrs as $fbr){
            $subIngs=Database::all("SELECT product_id FROM base_recipe_ingredients WHERE base_recipe_id=? AND product_id IS NOT NULL",[$fbr['base_recipe_id']]);
            foreach($subIngs as $si)$addAllergen($si['product_id']);
        }
    }
    $result['step']='alergenos';
    $result['alergenos_count']=count($allergensSeen);

    // PASO 7: Generar HTML de alérgenos
    $baseUrl='https://symbio.cookinup.es/assets/alergenos/';
    $contains=array_filter($allergensSeen,fn($a)=>$a['contains']);
    $traces=array_filter($allergensSeen,fn($a)=>$a['traces']&&!$a['contains']);
    $allergenHtml='';
    if($contains){
        $allergenHtml.='<div>Contiene: ';
        foreach($contains as $a){
            $iconFile=$a['icon_file']??'';
            $allergenHtml.=$a['allergen_name'].' ';
        }
        $allergenHtml.='</div>';
    }
    $result['step']='allergenHtml';
    $result['allergenHtml_len']=strlen($allergenHtml);

    // PASO 8: Generar HTML de fases
    $fasesHtml='';
    foreach($fases as $i=>$f){
        $fasesHtml.='<div>'.($i+1).'. '.htmlspecialchars($f['fase_nombre']??'').'</div>';
    }
    $result['step']='fasesHtml';
    $result['fasesHtml_len']=strlen($fasesHtml);

    $result['step']='ALL_OK';

} catch(Throwable $e) {
    $result['error']=$e->getMessage();
    $result['file']=$e->getFile();
    $result['line']=$e->getLine();
    $result['trace']=substr($e->getTraceAsString(),0,500);
}

header('Content-Type: application/json');
echo json_encode($result,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE);
