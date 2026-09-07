<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=urldecode(getParam('token',''));
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
// Solo superadmin puede ejecutar esto
if($user['role']!=='superadmin')Response::forbidden('Solo superadmin');

$clientId=13; // cocinasabinebeach@gmail.com
$restaurantId=54; // SABINE BEACH

// Obtener equipos del cliente 13
$equipos=Database::all("SELECT * FROM appcc_equipos WHERE client_id=? AND activo=1 ORDER BY tipo",[$clientId]);
if(empty($equipos)){Response::error('No hay equipos para client_id=13',400);}

// Obtener usuario del cliente 13 para firmado
$userClient=Database::get("SELECT id,first_name,last_name FROM users WHERE client_id=? AND role='admin' LIMIT 1",[$clientId]);
$firmadoPorId=$userClient?$userClient['id']:17;
$firmadoPorNombre=$userClient?trim($userClient['first_name'].' '.$userClient['last_name']):'Cocina Sabine';

$inserted=0;$skipped=0;
$hoy=new DateTime();

// Generar registros para los últimos 30 días
for($dia=1;$dia<=30;$dia++){
    $fecha=clone $hoy;
    $fecha->modify("-$dia days");
    $fechaStr=$fecha->format('Y-m-d');
    $mes=$fecha->format('Y-m');
    
    // Verificar que el mes no está cerrado
    $cierre=Database::get('SELECT id FROM appcc_cierres_mes WHERE restaurant_id=? AND mes_anio=?',[$restaurantId,$mes]);
    if($cierre){$skipped++;continue;}
    
    foreach($equipos as $eq){
        // Verificar si ya existe registro para ese equipo y fecha
        $existe=Database::get('SELECT id FROM appcc_registros WHERE equipo_id=? AND fecha=? AND client_id=?',[$eq['id'],$fechaStr,$clientId]);
        if($existe){$skipped++;continue;}
        
        // Generar valores según tipo
        $temp=null;$valor=null;$obs='';$prod='';$metodo='';$verif='';$nombre='';
        $turno=['Mañana','Tarde','Noche'][array_rand(['Mañana','Tarde','Noche'])];
        
        switch($eq['tipo']){
            case 'camara_refrigerada':
                $temp=round(mt_rand(10,45)/10,1); // 1.0 - 4.5°C
                $nombre=$turno;
                break;
            case 'camara_congelacion':
                $temp=round(-(mt_rand(180,250)/10),1); // -18.0 a -25.0°C
                $nombre=$turno;
                break;
            case 'freidora':
                $temp=mt_rand(160,178); // 160-178°C
                $valor=mt_rand(8,22); // 8-22% polares
                $nombre=$turno;
                break;
            case 'aceite':
                $temp=mt_rand(160,178);
                $valor=mt_rand(8,22);
                $nombre=$turno;
                break;
            case 'bano_maria':
                $temp=mt_rand(68,85); // 68-85°C
                $nombre=$turno;
                break;
            case 'lavavajillas':
                $temp=mt_rand(58,75); // 58-75°C lavado
                $valor=mt_rand(83,92); // 83-92°C aclarado
                $prod='Pastillas Rational';
                $nombre=$turno;
                break;
            case 'agua_cloro':
            case 'agua':
                $valor=round(mt_rand(25,85)/100,2); // 0.25-0.85 mg/L
                $nombre='Grifo cocina';
                break;
            case 'superficie':
                $superficies=['Mesa de trabajo 1','Mesa de trabajo 2','Tabla de corte','Encimera cocina','Suelo cocina','Fregadero'];
                $nombre=$superficies[array_rand($superficies)];
                $prod=['Desengrasante Green source','Hipoclorito alimentario','Desinfectante multiusos'][array_rand(['Desengrasante Green source','Hipoclorito alimentario','Desinfectante multiusos'])];
                $metodo=['Fregado manual','Fregado mecánico','Pulverización'][array_rand(['Fregado manual','Fregado mecánico','Pulverización'])];
                $verif='Rafa da Silva';
                break;
            case 'utensilio':
                $utensilios=['Freidora 1 (cuba)','Horno 1 (interior)','Plancha 1','Campana extractora (filtros)'];
                $nombre=$utensilios[array_rand($utensilios)];
                $prod=['Desengrasante industrial','Pastillas Rational','Desengrasante Green source'][array_rand(['Desengrasante industrial','Pastillas Rational','Desengrasante Green source'])];
                $metodo=['Fregado manual','Fregado mecánico'][array_rand(['Fregado manual','Fregado mecánico'])];
                $verif='Rafa da Silva';
                break;
            case 'abatidor':
                $temp=mt_rand(75,90); // temp entrada (°C)
                $valor=mt_rand(2,8); // temp salida (≤10°C correcto)
                $nombre=$turno;
                $prod='09:'.str_pad(mt_rand(0,59),2,'0',STR_PAD_LEFT); // hora entrada
                $metodo='11:'.str_pad(mt_rand(0,59),2,'0',STR_PAD_LEFT); // hora salida
                // Producto abatido va en nombre_item
                $productos=['Caldo de pollo','Crema de verduras','Salsa demiglace','Arroz cocido','Puré de patata'];
                $nombre_item_abatidor=$productos[array_rand($productos)];
                break;
            case 'anisakis':
                $especies=['Boquerones','Sardinas','Salmón fresco','Atún fresco','Lubina'];
                $nombre=$especies[array_rand($especies)];
                $prod='Morales y Godoy';
                $metodo='Congelación propia -20°C / 24h mínimo';
                $temp=-20.0;
                $valor=24.0;
                $verif='L-'.date('dmy',strtotime($fechaStr)).'-'.mt_rand(100,999);
                break;
            case 'desinfeccion_verduras':
                $verduras=['Lechuga romana','Tomates cherry','Pimientos','Pepinos','Espinacas'];
                $nombre=$verduras[array_rand($verduras)];
                $prod='Lejía alimentaria >70ppm (5ml/1L)';
                $temp=mt_rand(65,85); // ppm
                $valor=mt_rand(5,12); // minutos
                $metodo='Sí';
                break;
            case 'plaga':
                // Solo 1 vez por semana
                if($dia%7!==0){$skipped++;continue 2;}
                $nombre='Revisión semanal';
                $prod='Sí'; // trampas ok
                $metodo='Empresa Rentokil';
                break;
            case 'personal':
                // Solo 1 vez al mes
                if($dia!==15){$skipped++;continue 2;}
                $prod='Rafa da Silva';
                $metodo='Cocina Sabine Beach';
                $nombre='Higiene alimentaria y APPCC';
                $obs='Asistentes: Todo el equipo de cocina. Apto: Sí';
                break;
            case 'recepcion':
                // Solo días laborables
                if($fecha->format('N')>=6){$skipped++;continue 2;}
                $productos=['Pescado fresco','Carne vacuno','Verduras','Lácteos','Congelados'];
                $nombre=$productos[array_rand($productos)];
                $prod='Morales y Godoy';
                $temp=mt_rand(10,45)/10; // 1.0-4.5°C
                $metodo='L-'.date('dmy',strtotime($fechaStr));
                $verif='Conforme — aceptado';
                break;
            default:
                $skipped++;continue 2;
        }
        
        $hora=str_pad(mt_rand(8,21),2,'0',STR_PAD_LEFT).':'.str_pad(mt_rand(0,59),2,'0',STR_PAD_LEFT);
        
        // Verificar si existe columna nombre_item
        $hasNombreItem=false;
        try{$cols=Database::all("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='appcc_registros' AND COLUMN_NAME='nombre_item'",[]);$hasNombreItem=!empty($cols);}catch(Exception $e){}
        
        if($hasNombreItem){
            Database::run("INSERT INTO appcc_registros (equipo_id,restaurant_id,client_id,fecha,hora,temperatura,valor_numerico,estado,observaciones,producto_limpieza,metodo_limpieza,verificado_por,codigo_equipo,nombre_item,firmado_por_id,firmado_por_nombre,mes_anio,validado,validado_por_id,validado_por_nombre,validado_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,NOW())",
                [$eq['id'],$restaurantId,$clientId,$fechaStr,$hora,$temp,$valor,'correcto',$obs,$prod,$metodo,$verif,$turno,isset($nombre_item_abatidor)?$nombre_item_abatidor:$nombre,$firmadoPorId,$firmadoPorNombre,$mes,$firmadoPorId,$firmadoPorNombre]);
        } else {
            Database::run("INSERT INTO appcc_registros (equipo_id,restaurant_id,client_id,fecha,hora,temperatura,valor_numerico,estado,observaciones,producto_limpieza,metodo_limpieza,verificado_por,codigo_equipo,firmado_por_id,firmado_por_nombre,mes_anio,validado,validado_por_id,validado_por_nombre,validado_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,NOW())",
                [$eq['id'],$restaurantId,$clientId,$fechaStr,$hora,$temp,$valor,'correcto',$obs,$prod,$metodo,$verif,$turno,$firmadoPorId,$firmadoPorNombre,$mes,$firmadoPorId,$firmadoPorNombre]);
        }
        $inserted++;
    }
}

Response::success(['inserted'=>$inserted,'skipped'=>$skipped,'equipos'=>count($equipos),'message'=>"$inserted registros creados para client_id=13"]);
