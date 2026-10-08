<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);
$isAdmin=in_array($user['role'],['admin','superadmin']);
$isChef=$user['role']==='chef';
$isStaff=$user['role']==='staff';
$userRestaurantId=(int)($user['restaurantId']??0);

if($method==='GET'){
    $equipoId=(int)($_GET['equipo_id']??0);
    $restaurantId=(int)($_GET['restaurant_id']??0);
    $mes=getParam('mes','');
    $fecha=getParam('fecha','');
    
    $where='WHERE ar.client_id=?';$params=[$clientId];
    if($equipoId){$where.=' AND ar.equipo_id=?';$params[]=$equipoId;}
    if($restaurantId){$where.=' AND ar.restaurant_id=?';$params[]=$restaurantId;}
    elseif($isStaff&&$userRestaurantId){$where.=' AND ar.restaurant_id=?';$params[]=$userRestaurantId;}
    elseif($isChef&&$userRestaurantId){$where.=' AND ar.restaurant_id=?';$params[]=$userRestaurantId;}
    if($mes){$where.=' AND ar.mes_anio=?';$params[]=$mes;}
    if($fecha){$where.=' AND ar.fecha=?';$params[]=$fecha;}
    
    $registros=Database::all("SELECT ar.*,ae.nombre as equipo_nombre,ae.tipo as equipo_tipo,ae.temperatura_min,ae.temperatura_max FROM appcc_registros ar JOIN appcc_equipos ae ON ar.equipo_id=ae.id $where ORDER BY ar.fecha DESC,ar.hora DESC LIMIT 200",$params);
    Response::success(['registros'=>$registros]);
}

if($method==='POST'){
    $body=getBody();
    $action=$body['action']??'create';
    
    if($action==='resolver'){
        if(!$isAdmin&&!$isChef)Response::forbidden('Solo admin o chef pueden resolver incidencias');
        $id=(int)($body['id']??0);
        $reg=Database::get('SELECT * FROM appcc_registros WHERE id=? AND client_id=?',[$id,$clientId]);
        if(!$reg)Response::notFound('Registro no encontrado');
        if($isChef&&$reg['restaurant_id']!=$userRestaurantId)Response::forbidden('Solo puedes resolver registros de tu restaurante');
        Database::run("UPDATE appcc_registros SET accion_correctora=?,accion_fecha=? WHERE id=?",
            [sanitize($body['accionCorrectora']??''),sanitize($body['accionFecha']??date('Y-m-d')),$id]);
        Response::success([],'Incidencia resuelta correctamente');
    }
    
    if($action==='validar'){
        if(!$isAdmin&&!$isChef)Response::forbidden('Solo admin o chef pueden validar');
        $id=(int)($body['id']??0);
        $reg=Database::get('SELECT * FROM appcc_registros WHERE id=? AND client_id=?',[$id,$clientId]);
        if(!$reg)Response::notFound('Registro no encontrado');
        if($isChef&&$reg['restaurant_id']!=$userRestaurantId)Response::forbidden('Solo puedes validar registros de tu restaurante');
        Database::run("UPDATE appcc_registros SET validado=1,validado_por_id=?,validado_por_nombre=?,validado_at=NOW() WHERE id=?",
            [$user['id'],trim(($user['firstName']??$user['first_name']??'').' '.($user['lastName']??$user['last_name']??'')),$id]);
        Response::success([],'Registro validado');
    }
    
    // Crear registro
    $equipoId=(int)($body['equipoId']??0);if(!$equipoId)Response::error('Equipo requerido',400);
    $eq=Database::get('SELECT * FROM appcc_equipos WHERE id=? AND client_id=? AND activo=1',[$equipoId,$clientId]);
    if(!$eq)Response::notFound('Equipo no encontrado');
    if($isStaff&&$eq['restaurant_id']!=$userRestaurantId)Response::forbidden('Solo puedes registrar en tu restaurante');
    
    $fecha=$body['fecha']??date('Y-m-d');
    $mes=substr($fecha,0,7);
    $cierre=Database::get('SELECT id FROM appcc_cierres_mes WHERE restaurant_id=? AND mes_anio=?',[$eq['restaurant_id'],$mes]);
    if($cierre)Response::error('Este mes ya está cerrado. No se pueden añadir registros.',409);
    
    $firmadoPor=trim(($user['firstName']??$user['first_name']??'').' '.($user['lastName']??$user['last_name']??''));
    $estado=$body['estado']??'correcto';
    $autoValidado=in_array($user['role'],['admin','superadmin','chef'])?1:0;
    $validadoPorId=$autoValidado?$user['id']:null;
    $validadoPorNombre=$autoValidado?$firmadoPor:null;
    $validadoAt=$autoValidado?date('Y-m-d H:i:s'):null;
    
    // Campos opcionales
    $productoLimpieza=sanitize($body['productoLimpieza']??'');
    $metodoLimpieza=sanitize($body['metodoLimpieza']??'');
    $verificadoPor=sanitize($body['verificadoPor']??'');
    $superficieZona=sanitize($body['superficieZona']??'');
    $puntoMedicion=sanitize($body['puntoMedicion']??'');
    $nombreItem=sanitize($body['nombreItem']??'');
    $codigoEquipo=sanitize($body['codigoEquipo']??'');
    $formadorCif=sanitize($body['formadorCif']??'');
    $formadorDireccion=sanitize($body['formadorDireccion']??'');

    // Verificar columnas disponibles
    $hasLimpiezaCols=false;
    try{Database::get("SELECT producto_limpieza FROM appcc_registros LIMIT 1");$hasLimpiezaCols=true;}catch(Exception $e){}
    $hasExtraCols=false;
    try{Database::get("SELECT superficie_zona FROM appcc_registros LIMIT 1");$hasExtraCols=true;}catch(Exception $e){}
    $hasNombreItem=false;
    try{Database::get("SELECT nombre_item FROM appcc_registros LIMIT 1");$hasNombreItem=true;}catch(Exception $e){}
    $hasFormadorCols=false;
    try{Database::get("SELECT formador_empresa FROM appcc_registros LIMIT 1");$hasFormadorCols=true;}catch(Exception $e){}

    if($hasLimpiezaCols && $hasExtraCols && $hasNombreItem){
        Database::run("INSERT INTO appcc_registros (equipo_id,restaurant_id,client_id,fecha,hora,temperatura,valor_numerico,estado,observaciones,producto_limpieza,metodo_limpieza,verificado_por,superficie_zona,punto_medicion,codigo_equipo,nombre_item,formador_empresa,formador_cif,formador_direccion,foto_url,accion_correctora,accion_fecha,firmado_por_id,firmado_por_nombre,mes_anio,validado,validado_por_id,validado_por_nombre,validado_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            [$equipoId,$eq['restaurant_id'],$clientId,$fecha,$body['hora']??date('H:i'),$body['temperatura']??null,$body['valorNumerico']??null,$estado,sanitize($body['observaciones']??''),$productoLimpieza,$metodoLimpieza,$verificadoPor,$superficieZona,$puntoMedicion,$codigoEquipo,$nombreItem,$puntoMedicion,$formadorCif,$formadorDireccion,$body['fotoUrl']??null,sanitize($body['accionCorrectora']??''),$body['accionFecha']??null,$user['id'],$firmadoPor,$mes,$autoValidado,$validadoPorId,$validadoPorNombre,$validadoAt]);
    } elseif($hasLimpiezaCols && $hasExtraCols){
        Database::run("INSERT INTO appcc_registros (equipo_id,restaurant_id,client_id,fecha,hora,temperatura,valor_numerico,estado,observaciones,producto_limpieza,metodo_limpieza,verificado_por,superficie_zona,punto_medicion,foto_url,accion_correctora,accion_fecha,firmado_por_id,firmado_por_nombre,mes_anio,validado,validado_por_id,validado_por_nombre,validado_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            [$equipoId,$eq['restaurant_id'],$clientId,$fecha,$body['hora']??date('H:i'),$body['temperatura']??null,$body['valorNumerico']??null,$estado,sanitize($body['observaciones']??''),$productoLimpieza,$metodoLimpieza,$verificadoPor,$superficieZona,$puntoMedicion,$body['fotoUrl']??null,sanitize($body['accionCorrectora']??''),$body['accionFecha']??null,$user['id'],$firmadoPor,$mes,$autoValidado,$validadoPorId,$validadoPorNombre,$validadoAt]);
    } elseif($hasLimpiezaCols){
        Database::run("INSERT INTO appcc_registros (equipo_id,restaurant_id,client_id,fecha,hora,temperatura,valor_numerico,estado,observaciones,producto_limpieza,metodo_limpieza,verificado_por,foto_url,accion_correctora,accion_fecha,firmado_por_id,firmado_por_nombre,mes_anio,validado,validado_por_id,validado_por_nombre,validado_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            [$equipoId,$eq['restaurant_id'],$clientId,$fecha,$body['hora']??date('H:i'),$body['temperatura']??null,$body['valorNumerico']??null,$estado,sanitize($body['observaciones']??''),$productoLimpieza,$metodoLimpieza,$verificadoPor,$body['fotoUrl']??null,sanitize($body['accionCorrectora']??''),$body['accionFecha']??null,$user['id'],$firmadoPor,$mes,$autoValidado,$validadoPorId,$validadoPorNombre,$validadoAt]);
    } else {
        Database::run("INSERT INTO appcc_registros (equipo_id,restaurant_id,client_id,fecha,hora,temperatura,valor_numerico,estado,observaciones,foto_url,accion_correctora,accion_fecha,firmado_por_id,firmado_por_nombre,mes_anio,validado,validado_por_id,validado_por_nombre,validado_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            [$equipoId,$eq['restaurant_id'],$clientId,$fecha,$body['hora']??date('H:i'),$body['temperatura']??null,$body['valorNumerico']??null,$estado,sanitize($body['observaciones']??''),$body['fotoUrl']??null,sanitize($body['accionCorrectora']??''),$body['accionFecha']??null,$user['id'],$firmadoPor,$mes,$autoValidado,$validadoPorId,$validadoPorNombre,$validadoAt]);
    }
    $newId=(int)Database::lastInsertId();
    // Guardar asistentes en tabla específica si es registro de formación personal
    if($newId && !empty($productoLimpieza)){
        $asistentesJson=json_decode($productoLimpieza,true);
        if(is_array($asistentesJson)&&count($asistentesJson)>0){
            try{Database::run('DELETE FROM appcc_formacion_asistentes WHERE registro_id=?',[$newId]);}catch(Exception $e){}
            foreach($asistentesJson as $idx=>$a){
                $nombre=trim($a['nombre']??'');
                if(!$nombre)continue;
                try{Database::run('INSERT INTO appcc_formacion_asistentes (registro_id,nombre,dni,apto,sort_order) VALUES (?,?,?,?,?)',
                    [$newId,$nombre,trim($a['dni']??''),trim($a['apto']??''),$idx+1]);}catch(Exception $e){}
            }
        }
    }
    Response::success(['id'=>$newId],'Registro creado',201);
}
Response::error('Metodo no permitido',405);