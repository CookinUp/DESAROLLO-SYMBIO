<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);
$isAdmin=in_array($user['role'],['admin','superadmin']);
$isChef=$user['role']==='chef';
$userRestaurantId=(int)($user['restaurantId']??0);

if($method==='GET'){
    $restaurantId=(int)($_GET['restaurant_id']??0);
    $where='WHERE cm.client_id=?';$params=[$clientId];
    if($restaurantId){$where.=' AND cm.restaurant_id=?';$params[]=$restaurantId;}
    try{
        $cierres=Database::all("SELECT cm.id,cm.restaurant_id,cm.client_id,cm.mes_anio,cm.total_registros,cm.registros_correctos,cm.registros_incidencias,cm.porcentaje_cumplimiento,cm.cerrado_por_id,cm.cerrado_por_nombre,cm.cerrado_at,cm.notas,r.name as restaurant_name FROM appcc_cierres_mes cm LEFT JOIN restaurants r ON cm.restaurant_id=r.id $where ORDER BY cm.cerrado_at DESC",$params);
    }catch(Exception $e){$cierres=[];}
    Response::success(['cierres'=>$cierres]);
}

if($method==='POST'){
    if(!$isAdmin&&!$isChef)Response::forbidden('Solo admin o chef pueden cerrar el mes');
    $body=getBody();
    $restaurantId=(int)($body['restaurantId']??0);if(!$restaurantId)Response::error('Restaurante requerido',400);
    $mes=$body['mes']??date('Y-m');
    try{$existing=Database::get('SELECT id FROM appcc_cierres_mes WHERE restaurant_id=? AND mes_anio=?',[$restaurantId,$mes]);}catch(Exception $e){$existing=null;}
    if($existing)Response::error('Este mes ya esta cerrado',409);
    try{
        $stats=Database::get("SELECT COUNT(*) as total,SUM(estado='correcto') as correctos,SUM(estado='incidencia') as incidencias FROM appcc_registros WHERE restaurant_id=? AND mes_anio=? AND client_id=?",[$restaurantId,$mes,$clientId]);
        // Debug: ver qué meses hay disponibles
        $mesesDisponibles=Database::all("SELECT DISTINCT mes_anio,COUNT(*) as cnt FROM appcc_registros WHERE restaurant_id=? AND client_id=? GROUP BY mes_anio ORDER BY mes_anio DESC LIMIT 5",[$restaurantId,$clientId]);
        error_log("[APPCC Cierre] Mes solicitado: $mes | Meses disponibles: ".json_encode($mesesDisponibles)." | Stats: ".json_encode($stats));
    }catch(Exception $e){$stats=['total'=>0,'correctos'=>0,'incidencias'=>0];}
    $total=(int)($stats['total']??0);
    $correctos=(int)($stats['correctos']??0);
    $incidencias=(int)($stats['incidencias']??0);
    $pct=$total>0?round($correctos/$total*100,2):0;
    $firmadoPor=trim(($user['firstName']??$user['first_name']??'').' '.($user['lastName']??$user['last_name']??''));
    try{
        Database::run("INSERT INTO appcc_cierres_mes (restaurant_id,client_id,mes_anio,total_registros,registros_correctos,registros_incidencias,porcentaje_cumplimiento,cerrado_por_id,cerrado_por_nombre,notas) VALUES (?,?,?,?,?,?,?,?,?,?)",
            [$restaurantId,$clientId,$mes,$total,$correctos,$incidencias,$pct,$user['id'],$firmadoPor,sanitize($body['notas']??'')]);
        Database::run("UPDATE appcc_registros SET mes_cerrado=1 WHERE restaurant_id=? AND mes_anio=? AND client_id=?",[$restaurantId,$mes,$clientId]);
    }catch(Exception $e){Response::error('Error al cerrar mes: '.$e->getMessage(),500);}
    Response::success(['total'=>$total,'correctos'=>$correctos,'incidencias'=>$incidencias,'pct'=>$pct],'Mes cerrado correctamente');
}

if($method==='DELETE'){
    if(!$isAdmin)Response::forbidden('Solo admin puede reabrir el mes');
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    try{
        $cierre=Database::get('SELECT * FROM appcc_cierres_mes WHERE id=? AND client_id=?',[$id,$clientId]);
        if(!$cierre)Response::notFound('Cierre no encontrado');
        Database::run('DELETE FROM appcc_cierres_mes WHERE id=?',[$id]);
        Database::run("UPDATE appcc_registros SET mes_cerrado=0 WHERE restaurant_id=? AND mes_anio=? AND client_id=?",[$cierre['restaurant_id'],$cierre['mes_anio'],$clientId]);
    }catch(Exception $e){Response::error('Error: '.$e->getMessage(),500);}
    Response::success([],'Mes reabierto');
}
Response::error('Metodo no permitido',405);
