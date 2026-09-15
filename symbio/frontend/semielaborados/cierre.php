<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$userRestId=!empty($user['restaurantId'])?(int)$user['restaurantId']:0;

if($method==='GET'){
    // Listar cierres existentes
    $restaurantId=(int)getParam('restaurant_id',$userRestId);
    $cierres=Database::all("SELECT sc.*,r.name as restaurant_name FROM semielaborados_cierres sc LEFT JOIN restaurants r ON sc.restaurant_id=r.id WHERE sc.client_id=? ".($restaurantId?"AND sc.restaurant_id=? ":"")."ORDER BY sc.fecha_cierre DESC",array_filter([$clientId,$restaurantId?:null]));
    Response::success(['cierres'=>$cierres]);
}

if($method==='POST'){
    Auth::blockIfReadOnly();
    if(!in_array($user['role'],['admin','chef']))Response::forbidden('Sin permisos');
    try{
    $body=getBody();
    $restaurantId=!empty($body['restaurantId'])?(int)$body['restaurantId']:$userRestId;
    if(!$restaurantId)Response::error('Restaurante requerido',400);
    $tipo=sanitize($body['tipo']??'mensual'); // mensual | temporada | anual
    $fechaCierre=$body['fechaCierre']??date('Y-m-d');
    $notas=sanitize($body['notas']??'');

    // Obtener todo el stock actual del restaurante
    $stock=Database::all("SELECT ss.*,br.name as recipe_name,br.net_unit FROM semielaborados_stock ss LEFT JOIN base_recipes br ON ss.base_recipe_id=br.id WHERE ss.restaurant_id=? AND ss.is_active=1 ORDER BY ss.nombre",[$restaurantId]);

    // Calcular valor económico de cada item
    $items=[];$totalValor=0;
    foreach($stock as $s){
        // Obtener coste de la receta base
        $recipe=Database::get('SELECT net_cost_per_unit,total_cost,net_quantity FROM base_recipes WHERE id=?',[$s['base_recipe_id']]);
        $costePorUnidad=(float)($recipe['net_cost_per_unit']??0);
        if($costePorUnidad<=0&&(float)($recipe['net_quantity']??0)>0){
            $costePorUnidad=(float)($recipe['total_cost']??0)/(float)$recipe['net_quantity'];
        }
        $valorTotal=round($costePorUnidad*(float)$s['cantidad_disponible'],2);
        $totalValor+=$valorTotal;
        $items[]=[
            'stock_id'=>$s['id'],
            'base_recipe_id'=>$s['base_recipe_id'],
            'nombre'=>$s['nombre'],
            'unidad'=>$s['unidad'],
            'cantidad'=>(float)$s['cantidad_disponible'],
            'ubicacion'=>$s['ubicacion'],
            'coste_por_unidad'=>round($costePorUnidad,4),
            'valor_total'=>$valorTotal,
            'fecha_caducidad'=>$s['fecha_caducidad'],
            'lote'=>$s['lote'],
        ];
    }

    // Obtener movimientos del período
    $fechaInicio=$body['fechaInicio']??date('Y-m-01');
    $totalEntradas=(float)(Database::get("SELECT COALESCE(SUM(sm.cantidad),0) as total FROM semielaborados_movimientos sm JOIN semielaborados_stock ss ON sm.stock_id=ss.id WHERE ss.restaurant_id=? AND sm.tipo='entrada' AND sm.fecha BETWEEN ? AND ?",[$restaurantId,$fechaInicio,$fechaCierre])['total']??0);
    $totalSalidas=(float)(Database::get("SELECT COALESCE(SUM(sm.cantidad),0) as total FROM semielaborados_movimientos sm JOIN semielaborados_stock ss ON sm.stock_id=ss.id WHERE ss.restaurant_id=? AND sm.tipo='salida' AND sm.fecha BETWEEN ? AND ?",[$restaurantId,$fechaInicio,$fechaCierre])['total']??0);

    // Guardar cierre
    Database::run("INSERT INTO semielaborados_cierres (client_id,restaurant_id,tipo,fecha_cierre,fecha_inicio_periodo,items_json,total_valor,total_entradas_periodo,total_salidas_periodo,notas,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        [$clientId,$restaurantId,$tipo,$fechaCierre,$fechaInicio,json_encode($items,JSON_UNESCAPED_UNICODE),$totalValor,$totalEntradas,$totalSalidas,$notas,$user['email']]);
    $cierreId=(int)Database::lastInsertId();

    Response::success(['id'=>$cierreId,'items'=>$items,'total_valor'=>$totalValor,'total_entradas'=>$totalEntradas,'total_salidas'=>$totalSalidas],'Cierre de inventario registrado',201);
    }catch(Throwable $e){Response::error('Error generando cierre: '.$e->getMessage(),500);}
}
if($method==='DELETE'){
    Auth::blockIfReadOnly();
    if(!in_array($user['role'],['admin','chef']))Response::forbidden('Sin permisos');
    $id=(int)($_GET['id']??0);if(!$id)Response::error('ID requerido',400);
    $cierre=Database::get('SELECT * FROM semielaborados_cierres WHERE id=? AND client_id=?',[$id,$clientId]);
    if(!$cierre)Response::notFound('Cierre no encontrado');
    Database::run('DELETE FROM semielaborados_cierres WHERE id=?',[$id]);
    Response::success([],'Cierre eliminado');
}
Response::error('Metodo no permitido',405);
