<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();
// APPCC: permitir superadmin y usuarios con licencia activa
if($user['role']!=='superadmin'){Auth::requireActiveLicense($user);}
// Para superadmin, usar clientId del query param o 0
$clientId=(int)($user['clientId']??$user['client_id']??0);
// Si es superadmin, obtener clientId de la receta directamente
if($user['role']==='superadmin'&&!$clientId){
    $tmpId=(int)($_GET['id']??0);
    $tmpType=getParam('type','recipe');
    if($tmpType==='recipe'){$tmpE=Database::get('SELECT client_id FROM base_recipes WHERE id=? AND is_active=1',[$tmpId]);}
    else{$tmpE=Database::get('SELECT client_id FROM fichas_tecnicas WHERE id=? AND is_active=1',[$tmpId]);}
    if($tmpE)$clientId=(int)$tmpE['client_id'];
}
$type=getParam('type','recipe'); // recipe | ficha
$entityId=(int)($_GET['id']??0);
if(!$entityId)Response::error('ID requerido',400);

// Verificar pertenencia
if($type==='recipe'){
    $entity=Database::get('SELECT id,name,elaboration,ingredients_text FROM base_recipes WHERE id=? AND client_id=? AND is_active=1',[$entityId,$clientId]);
    $table='base_recipe_appcc_v2';$fk='base_recipe_id';
}else{
    $entity=Database::get('SELECT id,name,elaboration FROM fichas_tecnicas WHERE id=? AND client_id=? AND is_active=1',[$entityId,$clientId]);
    $table='ficha_appcc_v2';$fk='ficha_id';
}
if(!$entity)Response::notFound('Entidad no encontrada');

if($method==='GET'){
    $fases=Database::all("SELECT * FROM $table WHERE $fk=? ORDER BY orden",[$entityId]);
    Response::success(['fases'=>$fases,'entity'=>$entity]);
}

if($method==='POST'){
    Auth::requireAdmin();Auth::blockIfReadOnly();
    $body=getBody();
    $action=$body['action']??'save';
    
    if($action==='generate'){
        try {
            require_once __DIR__.'/generator.php';
            $fases=generateAPPCC($entity,$type,$entityId,$clientId,$user);
            if(empty($fases)){Response::error('El generador no produjo fases.',400);}
            // Eliminar fases anteriores generadas automáticamente
            Database::run("DELETE FROM $table WHERE $fk=? AND generado_automaticamente=1",[$entityId]);
            // Insertar nuevas
            $inserted=0;
            foreach($fases as $i=>$fase){
                try{
                    Database::run("INSERT INTO $table ($fk,fase_codigo,fase_nombre,descripcion_control,orden,peligro_biologico,peligro_quimico,peligro_fisico,frecuencia_medidas,responsable_medidas,medidas_preventivas,es_pcc,justificacion_pcc,limite_critico,metodo_control,frecuencia_control,responsable_control,acciones_correctoras,responsable_correctoras,registros_control,responsable_verificacion,metodo_verificacion,frecuencia_verificacion,registros_verificacion,procedimientos_verificacion,observaciones,generado_automaticamente) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)",
                        [$entityId,$fase['codigo'],$fase['nombre'],$fase['descripcion'],$i+1,$fase['peligro_biologico']??'',$fase['peligro_quimico']??'',$fase['peligro_fisico']??'',$fase['frecuencia_medidas']??'',$fase['responsable']??'',$fase['medidas_preventivas']??'',$fase['es_pcc']?1:0,$fase['justificacion_pcc']??'',$fase['limite_critico']??'',$fase['metodo_control']??'',$fase['frecuencia_control']??'',$fase['responsable']??'',$fase['acciones_correctoras']??'',$fase['responsable']??'',$fase['registros_control']??'',$fase['responsable']??'',$fase['metodo_verificacion']??'',$fase['frecuencia_verificacion']??'',$fase['registros_verificacion']??'',$fase['procedimientos']??'',$fase['observaciones']??'']);
                    $inserted++;
                }catch(Exception $eIns){
                    error_log('[APPCC] Error insertando fase '.$fase['codigo'].': '.$eIns->getMessage());
                    // Devolver error detallado en la respuesta para debug
                    if($inserted===0&&$i===0){Response::error('Error INSERT fase '.$fase['codigo'].': '.$eIns->getMessage(),500);}
                }
            }
            if($inserted===0){Response::error('No se pudieron insertar las fases. Verifica que las tablas APPCC v2 estén creadas en la BD (ejecuta appcc_v2_migration.sql).',500);}
            $saved=Database::all("SELECT * FROM $table WHERE $fk=? ORDER BY orden",[$entityId]);
            Response::success(['fases'=>$saved,'generated'=>$inserted],'APPCC generado correctamente');
        }catch(Exception $eGen){
            error_log('[APPCC] Error generando: '.$eGen->getMessage());
            Response::error('Error al generar APPCC: '.$eGen->getMessage(),500);
        }
    }
    
    if($action==='save_fase'){
        // Guardar/actualizar una fase
        $d=$body['fase']??[];
        $id=(int)($d['id']??0);
        if($id){
            Database::run("UPDATE $table SET fase_nombre=?,descripcion_control=?,peligro_biologico=?,peligro_quimico=?,peligro_fisico=?,frecuencia_medidas=?,responsable_medidas=?,medidas_preventivas=?,es_pcc=?,justificacion_pcc=?,limite_critico=?,metodo_control=?,frecuencia_control=?,responsable_control=?,acciones_correctoras=?,responsable_correctoras=?,registros_control=?,responsable_verificacion=?,metodo_verificacion=?,frecuencia_verificacion=?,registros_verificacion=?,procedimientos_verificacion=?,observaciones=?,updated_at=NOW() WHERE id=?",
                [sanitize($d['fase_nombre']??''),sanitize($d['descripcion_control']??''),sanitize($d['peligro_biologico']??''),sanitize($d['peligro_quimico']??''),sanitize($d['peligro_fisico']??''),sanitize($d['frecuencia_medidas']??''),sanitize($d['responsable_medidas']??''),sanitize($d['medidas_preventivas']??''),$d['es_pcc']??0,sanitize($d['justificacion_pcc']??''),sanitize($d['limite_critico']??''),sanitize($d['metodo_control']??''),sanitize($d['frecuencia_control']??''),sanitize($d['responsable_control']??''),sanitize($d['acciones_correctoras']??''),sanitize($d['responsable_correctoras']??''),sanitize($d['registros_control']??''),sanitize($d['responsable_verificacion']??''),sanitize($d['metodo_verificacion']??''),sanitize($d['frecuencia_verificacion']??''),sanitize($d['registros_verificacion']??''),sanitize($d['procedimientos_verificacion']??''),sanitize($d['observaciones']??''),$id]);
        }else{
            Database::run("INSERT INTO $table ($fk,fase_codigo,fase_nombre,descripcion_control,orden,peligro_biologico,peligro_quimico,peligro_fisico,frecuencia_medidas,responsable_medidas,medidas_preventivas,es_pcc,justificacion_pcc,limite_critico,metodo_control,frecuencia_control,responsable_control,acciones_correctoras,responsable_correctoras,registros_control,responsable_verificacion,metodo_verificacion,frecuencia_verificacion,registros_verificacion,procedimientos_verificacion,observaciones,generado_automaticamente) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)",
                [$entityId,sanitize($d['fase_codigo']??'CUSTOM'),sanitize($d['fase_nombre']??''),sanitize($d['descripcion_control']??''),(int)($d['orden']??99),sanitize($d['peligro_biologico']??''),sanitize($d['peligro_quimico']??''),sanitize($d['peligro_fisico']??''),sanitize($d['frecuencia_medidas']??''),sanitize($d['responsable_medidas']??''),sanitize($d['medidas_preventivas']??''),$d['es_pcc']??0,sanitize($d['justificacion_pcc']??''),sanitize($d['limite_critico']??''),sanitize($d['metodo_control']??''),sanitize($d['frecuencia_control']??''),sanitize($d['responsable_control']??''),sanitize($d['acciones_correctoras']??''),sanitize($d['responsable_correctoras']??''),sanitize($d['registros_control']??''),sanitize($d['responsable_verificacion']??''),sanitize($d['metodo_verificacion']??''),sanitize($d['frecuencia_verificacion']??''),sanitize($d['registros_verificacion']??''),sanitize($d['procedimientos_verificacion']??''),sanitize($d['observaciones']??'')]);
        }
        Response::success([],'Fase guardada');
    }
    
    if($action==='delete_fase'){
        $id=(int)($body['id']??0);
        Database::run("DELETE FROM $table WHERE id=? AND $fk=?",[$id,$entityId]);
        Response::success([],'Fase eliminada');
    }
}
Response::error('Metodo no permitido',405);
