<?php
require_once __DIR__.'/../config/bootstrap.php';
require_once __DIR__.'/recipe-parser.php';

$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();Auth::requireActiveLicense($user);Auth::requireModule($user,'recipes');
if(!in_array($user['role'],['admin','chef']))Response::forbidden('Solo admin o chef pueden importar recetas');
$clientId=(int)$user['clientId'];

// GET: Descargar plantilla
if($method==='GET'){
    $type=getParam('type','base');
    require __DIR__.'/recipe-template.php';
    exit;
}

// POST: Analizar archivo (preview) o confirmar importación
if($method==='POST'){
    $action=getParam('action','preview'); // preview | confirm
    $type=getParam('type','base'); // base | ficha

    if($action==='preview'){
        // Recibir archivo
        if(empty($_FILES['file']))Response::error('No se recibió ningún archivo',400);
        $file=$_FILES['file'];
        $ext=strtolower(pathinfo($file['name'],PATHINFO_EXTENSION));
        $allowed=['csv','xlsx','xls','docx','pdf'];
        if(!in_array($ext,$allowed))Response::error('Formato no soportado. Use: CSV, Excel, Word o PDF',400);
        if($file['size']>10*1024*1024)Response::error('El archivo no puede superar 10MB',400);

        $tmpPath=$file['tmp_name'];
        $recipes=[];

        try{
            switch($ext){
                case 'csv':
                    $content=file_get_contents($tmpPath);
                    // Detectar encoding y convertir a UTF-8
                    $enc=mb_detect_encoding($content,['UTF-8','ISO-8859-1','Windows-1252'],true);
                    if($enc && $enc!=='UTF-8') $content=mb_convert_encoding($content,'UTF-8',$enc);
                    $content=preg_replace('/^\xEF\xBB\xBF/','',$content); // quitar BOM
                    $recipes=RecipeParser::parseCsv($content,$type);
                    break;
                case 'xlsx':
                case 'xls':
                    require_once __DIR__.'/../lib/SimpleXLSX.php';
                    $recipes=RecipeParser::parseExcel($tmpPath,$type);
                    break;
                case 'docx':
                    $parsed=RecipeParser::parseWord($tmpPath);
                    // parseWord puede devolver: array de recetas (Word libro) o receta única
                    if(empty($parsed)) {
                        $recipes=[];
                    } elseif(isset($parsed['name'])) {
                        // Receta única — envolver en array
                        $recipes=[$parsed];
                    } elseif(isset($parsed[0]) && is_array($parsed[0])) {
                        // Array de recetas (Word libro de recetas)
                        $recipes=$parsed;
                    } else {
                        $recipes=[];
                    }
                    break;
                case 'pdf':
                    $parsed=RecipeParser::parsePDF($tmpPath);
                    // parsePDF puede devolver: receta única o array de recetas
                    if(empty($parsed)) {
                        $recipes=[];
                    } elseif(isset($parsed['name'])) {
                        // Receta única (Gastrokaizen, Symbio Desktop, etc.)
                        $recipes=[$parsed];
                    } elseif(isset($parsed[0]) && is_array($parsed[0])) {
                        // Array de recetas
                        $recipes=$parsed;
                    } else {
                        $recipes=[];
                    }
                    break;
            }
        }catch(Throwable $e){
            error_log('[IMPORT] Error: '.$e->getMessage().' en '.$e->getFile().':'.$e->getLine());
            Response::error('Error al procesar el archivo: '.$e->getMessage(),500);
        }

        if(empty($recipes))Response::error('No se detectaron recetas en el archivo. Verifica el formato.',400);

        // Detectar duplicados
        $table=$type==='ficha'?'fichas_tecnicas':'base_recipes';
        $existingNames=Database::all("SELECT name FROM $table WHERE client_id=? AND is_active=1",[$clientId]);
        $existingSet=array_flip(array_map(fn($r)=>strtolower(trim($r['name'])),$existingNames));

        $preview=[];
        foreach($recipes as $r){
            $isDuplicate=isset($existingSet[strtolower(trim($r['name']))]);
            $preview[]=[
                'name'=>$r['name'],
                'ingredient_count'=>count($r['ingredients']??[]),
                'has_elaboration'=>!empty($r['elaboration']),
                'is_duplicate'=>$isDuplicate,
                'import_name'=>$isDuplicate?$r['name'].' (importado '.date('d/m/Y').')':$r['name'],
                '_data'=>$r // datos completos para confirmar
            ];
        }

        Response::success(['recipes'=>$preview,'total'=>count($preview),'type'=>$type,'format'=>$ext]);
    }

    if($action==='confirm'){
        $body=getBody();
        $type=$body['type']??'base';
        $recipes=$body['recipes']??[];
        if(empty($recipes))Response::error('No hay recetas para importar',400);

        $imported=0;$skipped=0;$errors=[];

        foreach($recipes as $r){
            if(empty($r['import']))continue; // usuario desmarcó esta receta
            $data=$r['_data']??$r;
            $name=$r['import_name']??$data['name']??'';
            if(empty($name)){$skipped++;continue;}

            try{
                if($type==='ficha'){
                    // Buscar partida_id por nombre
                    $partidaId=null;
                    if(!empty($data['partida'])){
                        $p=Database::get('SELECT id FROM partidas WHERE name LIKE ? LIMIT 1',['%'.$data['partida'].'%']);
                        if($p)$partidaId=$p['id'];
                    }
                    Database::run("INSERT INTO fichas_tecnicas (client_id,partida_id,name,name_en,season,portions,elaboration,vajilla,temp_service,ratio_cost_income,vat_rate,notes,created_by,is_active) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1)",
                        [$clientId,$partidaId,$name,$data['name_en']??'',$data['season']??'TODO EL AÑO',$data['portions']??10,$data['elaboration']??'',$data['vajilla']??'',$data['temp_service']??'',$data['ratio']??25,$data['vat']??10,$data['notes']??'',$user['email']]);
                    $fichaId=(int)Database::lastInsertId();
                    // Insertar ingredientes (como texto, sin product_id)
                    foreach(($data['ingredients']??[]) as $idx=>$ing){
                        Database::run("INSERT INTO ficha_ingredients (ficha_id,quantity,unit,waste_percent,sort_order) VALUES (?,?,?,?,?)",
                            [$fichaId,$ing['quantity']??0,$ing['unit']??'kg',$ing['waste']??0,$idx+1]);
                    }
                } else {
                    // Buscar family_id y partida_id
                    $familyId=null;$partidaId=null;
                    if(!empty($data['family'])){
                        $f=Database::get('SELECT id FROM base_recipe_families WHERE name LIKE ? LIMIT 1',['%'.$data['family'].'%']);
                        if($f)$familyId=$f['id'];
                    }
                    if(!empty($data['partida'])){
                        $p=Database::get('SELECT id FROM partidas WHERE name LIKE ? LIMIT 1',['%'.$data['partida'].'%']);
                        if($p)$partidaId=$p['id'];
                    }
                    // Construir texto de ingredientes
                    $ingLines=[];
                    foreach(($data['ingredients']??[]) as $ing){
                        if(!empty($ing['name'])){
                            $qty=isset($ing['quantity'])&&$ing['quantity']>0?number_format((float)$ing['quantity'],3,',','.').' '.($ing['unit']??'').' ':'';
                            $ingLines[]=trim($qty.trim($ing['name']));
                        }
                    }
                    $ingText=implode("\n",$ingLines);
                    $elaboration=trim($data['elaboration']??'');
                    // INSERT robusto: con o sin ingredients_text
                    $hasIngText=false;
                    try{Database::get("SELECT ingredients_text FROM base_recipes LIMIT 1");$hasIngText=true;}catch(Throwable $e){}
                    // Compatibilidad: parsers usan net_quantity/net_unit, Gastrokaizen usaba yield_quantity/yield_unit
                    $netQty=$data['net_quantity']??$data['yield_quantity']??0;
                    $netUnit=$data['net_unit']??$data['yield_unit']??'kg';
                    if($hasIngText){
                        Database::run("INSERT INTO base_recipes (client_id,family_id,partida_id,name,elaboration,description,ingredients_text,net_quantity,net_unit,waste_percent,notes,created_by,is_active) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1)",
                            [$clientId,$familyId,$partidaId,$name,$elaboration,$data['description']??'',$ingText,$netQty,$netUnit,$data['waste_percent']??0,$data['notes']??'',$user['email']]);
                    }else{
                        Database::run("INSERT INTO base_recipes (client_id,family_id,partida_id,name,elaboration,description,net_quantity,net_unit,waste_percent,notes,created_by,is_active) VALUES (?,?,?,?,?,?,?,?,?,?,?,1)",
                            [$clientId,$familyId,$partidaId,$name,$elaboration,$data['description']??'',$netQty,$netUnit,$data['waste_percent']??0,$data['notes']??'',$user['email']]);
                    }
                    $recipeId=(int)Database::lastInsertId();
                    // Match exacto de ingredientes con productos
                    foreach(($data['ingredients']??[]) as $idx=>$ing){
                        if(empty($ing['name']))continue;
                        $ingName=trim($ing['name']);
                        $prod=Database::get("SELECT id FROM products WHERE (client_id=? OR client_id IS NULL) AND LOWER(name)=LOWER(?) AND is_active=1 ORDER BY CASE WHEN client_id=? THEN 0 ELSE 1 END LIMIT 1",[$clientId,$ingName,$clientId]);
                        if(!$prod && strlen($ingName)>5){
                            $prod=Database::get("SELECT id FROM products WHERE (client_id=? OR client_id IS NULL) AND LOWER(name) LIKE LOWER(?) AND is_active=1 ORDER BY CASE WHEN client_id=? THEN 0 ELSE 1 END LIMIT 1",[$clientId,'%'.$ingName.'%',$clientId]);
                        }
                        if($prod){
                            Database::run("INSERT INTO base_recipe_ingredients (base_recipe_id,product_id,quantity,unit,waste_percent,sort_order) VALUES (?,?,?,?,?,?)",
                                [$recipeId,$prod['id'],$ing['quantity']??0,$ing['unit']??'kg',$ing['waste_percent']??$ing['waste']??0,$idx+1]);
                        }
                    }
                }
                $imported++;
                logActivity($user['id'],$clientId,'import_recipe',$type==='ficha'?'ficha':'base_recipe',$imported);
            }catch(Exception $e){
                $errors[]=['name'=>$name,'error'=>$e->getMessage()];
                $skipped++;
            }
        }

        Response::success([
            'imported'=>$imported,
            'skipped'=>$skipped,
            'errors'=>$errors
        ],'Se importaron '.$imported.' recetas correctamente'.($skipped>0?" ($skipped omitidas)":''));
    }
}
Response::error('Método no permitido',405);
