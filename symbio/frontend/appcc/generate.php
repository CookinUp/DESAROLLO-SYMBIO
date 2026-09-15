<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();
// Permitir superadmin y usuarios con licencia activa
if($user['role']!=='superadmin'){Auth::requireActiveLicense($user);}
$clientId=(int)($user['clientId']??$user['client_id']??0);
$type=getParam('type','recipe');
$entityId=(int)($_GET['id']??0);
if(!$entityId)Response::error('ID requerido',400);

// Si es superadmin, obtener clientId de la receta
if($user['role']==='superadmin'&&!$clientId){
    if($type==='recipe'){$tmp=Database::get('SELECT client_id FROM base_recipes WHERE id=? AND is_active=1',[$entityId]);}
    else{$tmp=Database::get('SELECT client_id FROM fichas_tecnicas WHERE id=? AND is_active=1',[$entityId]);}
    if($tmp)$clientId=(int)$tmp['client_id'];
}

if($type==='recipe'){
    $entity=Database::get('SELECT id,name,elaboration,ingredients_text FROM base_recipes WHERE id=? AND client_id=? AND is_active=1',[$entityId,$clientId]);
    $table='base_recipe_appcc_v2';$fk='base_recipe_id';
}else{
    $entity=Database::get('SELECT id,name,elaboration FROM fichas_tecnicas WHERE id=? AND client_id=? AND is_active=1',[$entityId,$clientId]);
    $table='ficha_appcc_v2';$fk='ficha_id';
}
if(!$entity)Response::notFound('Entidad no encontrada');

require_once __DIR__.'/generator.php';
$fases=generateAPPCC($entity,$type,$entityId,$clientId,$user);
if(empty($fases))Response::error('El generador no produjo fases.',400);

Database::run("DELETE FROM $table WHERE $fk=? AND generado_automaticamente=1",[$entityId]);
$inserted=0;
$errors=[];
foreach($fases as $i=>$fase){
    try{
        Database::run("INSERT INTO $table ($fk,fase_codigo,fase_nombre,descripcion_control,orden,peligro_biologico,peligro_quimico,peligro_fisico,frecuencia_medidas,responsable_medidas,medidas_preventivas,es_pcc,justificacion_pcc,limite_critico,metodo_control,frecuencia_control,responsable_control,acciones_correctoras,responsable_correctoras,registros_control,responsable_verificacion,metodo_verificacion,frecuencia_verificacion,registros_verificacion,procedimientos_verificacion,observaciones,generado_automaticamente) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)",
            [$entityId,$fase['codigo'],$fase['nombre'],$fase['descripcion'],$i+1,$fase['peligro_biologico']??'',$fase['peligro_quimico']??'',$fase['peligro_fisico']??'',$fase['frecuencia_medidas']??'',$fase['responsable']??'',$fase['medidas_preventivas']??'',$fase['es_pcc']?1:0,$fase['justificacion_pcc']??'',$fase['limite_critico']??'',$fase['metodo_control']??'',$fase['frecuencia_control']??'',$fase['responsable']??'',$fase['acciones_correctoras']??'',$fase['responsable']??'',$fase['registros_control']??'',$fase['responsable']??'',$fase['metodo_verificacion']??'',$fase['frecuencia_verificacion']??'',$fase['registros_verificacion']??'',$fase['procedimientos']??'',$fase['observaciones']??'']);
        $inserted++;
    }catch(Exception $e){$errors[]=$fase['codigo'].': '.$e->getMessage();}
}
if($inserted===0)Response::error('No se pudieron insertar las fases: '.implode(', ',$errors),500);
$saved=Database::all("SELECT * FROM $table WHERE $fk=? ORDER BY orden",[$entityId]);
Response::success(['fases'=>$saved,'generated'=>$inserted],'APPCC generado correctamente');
