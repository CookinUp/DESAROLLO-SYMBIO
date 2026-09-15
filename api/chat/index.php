<?php
require_once __DIR__.'/../config/bootstrap.php';
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$clientId=(int)($user['clientId']??0);
$restaurantId=(int)($user['restaurantId']??0);
$isAdmin=in_array($user['role'],['admin','superadmin']);
$isChef=$user['role']==='chef';
$userId=(int)$user['id'];
$userNombre=trim(($user['firstName']??$user['first_name']??'').' '.($user['lastName']??$user['last_name']??''));
// Si el nombre está vacío, buscarlo en la BD
if(!$userNombre||$userNombre===' '){
    $dbUser=Database::get('SELECT first_name,last_name,email FROM users WHERE id=?',[$userId]);
    if($dbUser){
        $userNombre=trim(($dbUser['first_name']??'').' '.($dbUser['last_name']??''));
        if(!$userNombre)$userNombre=explode('@',$dbUser['email']??'')[0];
    }
}
if(!$userNombre)$userNombre='Usuario';
$userAvatar=$user['avatarUrl']??$user['avatar_url']??null;

// GET: obtener canales del restaurante
if($method==='GET'){
    $action=getParam('action','canales');
    
    if($action==='canales'){
        // Determinar restaurante: usar el del JWT, o el del parámetro, o el primero del cliente
        $restId=$restaurantId?:((int)getParam('restaurant_id',0));
        if(!$restId){
            // Admin sin restaurante asignado: buscar el primero del cliente
            $firstRest=Database::get('SELECT id FROM restaurants WHERE client_id=? AND is_active=1 ORDER BY id LIMIT 1',[$clientId]);
            if($firstRest)$restId=(int)$firstRest['id'];
        }
        if(!$restId)Response::error('Restaurante requerido',400);
        
        // Obtener el client_id real del restaurante (puede diferir del JWT en chef/staff)
        $restInfo=Database::get('SELECT client_id FROM restaurants WHERE id=? AND is_active=1',[$restId]);
        if($restInfo)$clientId=(int)$restInfo['client_id'];
        
        // Auto-crear canales si no existen para este restaurante
        $existeCanal=Database::get('SELECT id FROM chat_canales WHERE restaurant_id=? AND activo=1 LIMIT 1',[$restId]);
        if(!$existeCanal){
            $canalesDefault=[
                ['general','🏠 General','Canal general del restaurante',0],
                ['cocina','👨‍🍳 Cocina','Canal del equipo de cocina',0],
                ['operativa','📋 Operativa','Coordinación diaria de operaciones',0],
                ['avisos','📢 Avisos','Comunicados del responsable',1],
            ];
            foreach($canalesDefault as $c){
                Database::run(
                    "INSERT IGNORE INTO chat_canales (restaurant_id,client_id,tipo,nombre,descripcion,icono,solo_admin_escribe) VALUES (?,?,?,?,?,?,?)",
                    [$restId,$clientId,$c[0],$c[1],$c[2],mb_substr($c[1],0,2),$c[3]]
                );
            }
        }
        
        $canales=Database::all(
            "SELECT cc.*,
             (SELECT COUNT(*) FROM chat_mensajes cm WHERE cm.canal_id=cc.id AND cm.eliminado=0) as total_mensajes,
             (SELECT cm2.id FROM chat_mensajes cm2 WHERE cm2.canal_id=cc.id AND cm2.eliminado=0 ORDER BY cm2.id DESC LIMIT 1) as ultimo_msg_id,
             (SELECT cm3.contenido FROM chat_mensajes cm3 WHERE cm3.canal_id=cc.id AND cm3.eliminado=0 ORDER BY cm3.id DESC LIMIT 1) as ultimo_msg,
             (SELECT cm4.user_nombre FROM chat_mensajes cm4 WHERE cm4.canal_id=cc.id AND cm4.eliminado=0 ORDER BY cm4.id DESC LIMIT 1) as ultimo_msg_autor,
             (SELECT cm5.created_at FROM chat_mensajes cm5 WHERE cm5.canal_id=cc.id AND cm5.eliminado=0 ORDER BY cm5.id DESC LIMIT 1) as ultimo_msg_at,
             COALESCE((SELECT cl.ultimo_mensaje_id FROM chat_lecturas cl WHERE cl.canal_id=cc.id AND cl.user_id=?),0) as leido_hasta
             FROM chat_canales cc
             WHERE cc.restaurant_id=? AND cc.client_id=? AND cc.activo=1
             ORDER BY cc.tipo",
            [$userId,$restId,$clientId]
        );
        
        // Calcular no leídos por canal
        foreach($canales as &$c){
            $c['no_leidos']=$c['ultimo_msg_id']>$c['leido_hasta']?
                Database::get("SELECT COUNT(*) as cnt FROM chat_mensajes WHERE canal_id=? AND id>? AND eliminado=0",[$c['id'],$c['leido_hasta']])['cnt']:0;
        }
        
        Response::success(['canales'=>$canales]);
    }
    
    if($action==='mensajes'){
        $canalId=(int)getParam('canal_id',0);
        if(!$canalId)Response::error('Canal requerido',400);
        $canal=Database::get('SELECT * FROM chat_canales WHERE id=? AND client_id=? AND activo=1',[$canalId,$clientId]);
        if(!$canal)Response::notFound('Canal no encontrado');
        
        $desde=(int)getParam('desde',0); // ID desde el que cargar (para polling)
        $limit=(int)getParam('limit',50);
        
        if($desde>0){
            // Polling: solo mensajes nuevos
            $msgs=Database::all(
                "SELECT cm.*,
                 (SELECT COUNT(*) FROM chat_lecturas cl WHERE cl.canal_id=cm.canal_id AND cl.ultimo_mensaje_id>=cm.id) as leido_por
                 FROM chat_mensajes cm WHERE cm.canal_id=? AND cm.id>? AND cm.eliminado=0 ORDER BY cm.id ASC",
                [$canalId,$desde]
            );
        }else{
            // Carga inicial: últimos N mensajes
            $msgs=Database::all(
                "SELECT cm.*,
                 (SELECT COUNT(*) FROM chat_lecturas cl WHERE cl.canal_id=cm.canal_id AND cl.ultimo_mensaje_id>=cm.id) as leido_por
                 FROM chat_mensajes cm WHERE cm.canal_id=? AND cm.eliminado=0 ORDER BY cm.id DESC LIMIT $limit",
                [$canalId]
            );
            $msgs=array_reverse($msgs);
        }
        
        // Quién está escribiendo
        $typing=Database::all(
            "SELECT user_nombre FROM chat_typing WHERE canal_id=? AND user_id!=? AND updated_at > DATE_SUB(NOW(), INTERVAL 5 SECOND)",
            [$canalId,$userId]
        );
        
        // Marcar como leído
        $lastId=!empty($msgs)?end($msgs)['id']:0;
        if($lastId>0){
            Database::run(
                "INSERT INTO chat_lecturas (canal_id,user_id,ultimo_mensaje_id) VALUES (?,?,?) ON DUPLICATE KEY UPDATE ultimo_mensaje_id=GREATEST(ultimo_mensaje_id,?)",
                [$canalId,$userId,$lastId,$lastId]
            );
        }
        
        Response::success(['mensajes'=>$msgs,'typing'=>array_column($typing,'user_nombre'),'last_id'=>$lastId]);
    }
    
    if($action==='no_leidos'){
        // Total de no leídos en todos los canales del usuario
        $restId=$restaurantId?:(int)getParam('restaurant_id',0);
        if(!$restId){
            $firstRest=Database::get('SELECT id FROM restaurants WHERE client_id=? AND is_active=1 ORDER BY id LIMIT 1',[$clientId]);
            if($firstRest)$restId=(int)$firstRest['id'];
        }
        // Obtener client_id real del restaurante
        if($restId){$restInfo=Database::get('SELECT client_id FROM restaurants WHERE id=?',[$restId]);if($restInfo)$clientId=(int)$restInfo['client_id'];}
        $total=Database::get(
            "SELECT COUNT(*) as cnt FROM chat_mensajes cm
             JOIN chat_canales cc ON cm.canal_id=cc.id
             LEFT JOIN chat_lecturas cl ON cl.canal_id=cm.canal_id AND cl.user_id=?
             WHERE cc.restaurant_id=? AND cc.client_id=? AND cc.activo=1
             AND cm.eliminado=0 AND cm.user_id!=?
             AND cm.id > COALESCE(cl.ultimo_mensaje_id,0)",
            [$userId,$restId,$clientId,$userId]
        );
        Response::success(['no_leidos'=>(int)($total['cnt']??0)]);
    }
    
    if($action==='buscar'){
        $canalId=(int)getParam('canal_id',0);
        $q=getParam('q','');
        if(!$q||strlen($q)<2)Response::error('Búsqueda muy corta',400);
        $msgs=Database::all(
            "SELECT * FROM chat_mensajes WHERE canal_id=? AND eliminado=0 AND contenido LIKE ? ORDER BY id DESC LIMIT 20",
            [$canalId,'%'.$q.'%']
        );
        Response::success(['mensajes'=>$msgs]);
    }
}

// POST: enviar mensaje, typing, crear canal
if($method==='POST'){
    $body=getBody();
    $action=$body['action']??'mensaje';
    
    if($action==='mensaje'){
        $canalId=(int)($body['canalId']??0);
        if(!$canalId)Response::error('Canal requerido',400);
        $canal=Database::get('SELECT * FROM chat_canales WHERE id=? AND client_id=? AND activo=1',[$canalId,$clientId]);
        if(!$canal)Response::notFound('Canal no encontrado');
        
        // Verificar permisos de escritura
        if($canal['solo_admin_escribe']&&!$isAdmin)Response::forbidden('Solo admin puede escribir en este canal');
        
        $contenido=trim($body['contenido']??'');
        if(!$contenido&&empty($body['imagenUrl']))Response::error('Mensaje vacío',400);
        if(strlen($contenido)>2000)Response::error('Mensaje demasiado largo',400);
        
        // Procesar menciones
        $menciones=[];
        if(preg_match_all('/@(\w+)/u',$contenido,$matches)){
            foreach($matches[1] as $m){
                $u=Database::get("SELECT id,first_name,last_name FROM users WHERE (first_name LIKE ? OR last_name LIKE ?) AND client_id=? LIMIT 1",['%'.$m.'%','%'.$m.'%',$clientId]);
                if($u)$menciones[]=['id'=>$u['id'],'nombre'=>trim($u['first_name'].' '.$u['last_name'])];
            }
        }
        
        Database::run(
            "INSERT INTO chat_mensajes (canal_id,restaurant_id,client_id,user_id,user_nombre,user_avatar,contenido,tipo,imagen_url,ref_tipo,ref_id,ref_nombre,menciones) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            [$canalId,$canal['restaurant_id'],$clientId,$userId,$userNombre,$userAvatar,$contenido,
             $body['tipo']??'texto',$body['imagenUrl']??null,
             $body['refTipo']??null,$body['refId']??null,$body['refNombre']??null,
             !empty($menciones)?json_encode($menciones):null]
        );
        $newId=(int)Database::lastInsertId();
        
        // Marcar como leído para el emisor
        Database::run(
            "INSERT INTO chat_lecturas (canal_id,user_id,ultimo_mensaje_id) VALUES (?,?,?) ON DUPLICATE KEY UPDATE ultimo_mensaje_id=?",
            [$canalId,$userId,$newId,$newId]
        );
        
        // Notificación push a mencionados
        foreach($menciones as $m){
            if($m['id']!=$userId){
                try{
                    Database::run(
                        "INSERT INTO stock_alertas (client_id,restaurant_id,stock_id,tipo,mensaje) VALUES (?,?,0,'stock_bajo',?)",
                        [$clientId,$canal['restaurant_id'],'💬 '.$userNombre.' te mencionó en el chat: '.substr($contenido,0,80)]
                    );
                }catch(Exception $e){}
            }
        }
        
        $msg=Database::get('SELECT * FROM chat_mensajes WHERE id=?',[$newId]);
        Response::success(['mensaje'=>$msg],'Mensaje enviado',201);
    }
    
    if($action==='typing'){
        $canalId=(int)($body['canalId']??0);
        if(!$canalId)Response::error('Canal requerido',400);
        Database::run(
            "INSERT INTO chat_typing (canal_id,user_id,user_nombre,updated_at) VALUES (?,?,?,NOW()) ON DUPLICATE KEY UPDATE user_nombre=?,updated_at=NOW()",
            [$canalId,$userId,$userNombre,$userNombre]
        );
        Response::success([]);
    }
    
    if($action==='crear_canales'){
        // Crear canales por defecto para un restaurante nuevo
        if(!$isAdmin)Response::forbidden('Solo admin');
        $restId=(int)($body['restaurantId']??0);
        if(!$restId)Response::error('Restaurante requerido',400);
        
        $canalesDefault=[
            ['general','🏠 General','Canal general del restaurante','🏠',0],
            ['cocina','👨‍🍳 Cocina','Canal del equipo de cocina','👨‍🍳',0],
            ['operativa','📋 Operativa','Coordinación diaria de operaciones','📋',0],
            ['avisos','📢 Avisos','Comunicados del responsable','📢',1],
        ];
        
        foreach($canalesDefault as $c){
            $exists=Database::get('SELECT id FROM chat_canales WHERE restaurant_id=? AND tipo=?',[$restId,$c[0]]);
            if(!$exists){
                Database::run(
                    "INSERT INTO chat_canales (restaurant_id,client_id,tipo,nombre,descripcion,icono,solo_admin_escribe) VALUES (?,?,?,?,?,?,?)",
                    [$restId,$clientId,$c[0],$c[1],$c[2],$c[3],$c[4]]
                );
            }
        }
        Response::success([],'Canales creados');
    }
    
    if($action==='eliminar'){
        if(!$isAdmin&&!$isChef)Response::forbidden('Sin permisos');
        $msgId=(int)($body['msgId']??0);
        $msg=Database::get('SELECT * FROM chat_mensajes WHERE id=? AND client_id=?',[$msgId,$clientId]);
        if(!$msg)Response::notFound('Mensaje no encontrado');
        // Solo el autor o admin puede eliminar
        if($msg['user_id']!=$userId&&!$isAdmin)Response::forbidden('Solo puedes eliminar tus mensajes');
        Database::run('UPDATE chat_mensajes SET eliminado=1 WHERE id=?',[$msgId]);
        Response::success([],'Mensaje eliminado');
    }
}

Response::error('Método no permitido',405);
