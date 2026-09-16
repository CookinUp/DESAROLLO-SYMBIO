<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=urldecode(getParam('token',''));
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??0);
$restaurantId=(int)($_GET['restaurant_id']??0);
$mes=getParam('mes',date('Y-m'));
if(!$restaurantId)Response::error('Restaurante requerido',400);

$rest=Database::get('SELECT * FROM restaurants WHERE id=? AND client_id=? AND is_active=1',[$restaurantId,$clientId]);
if(!$rest)Response::notFound('Restaurante no encontrado');

$cierre=Database::get('SELECT cm.*,r.name as restaurant_name FROM appcc_cierres_mes cm LEFT JOIN restaurants r ON cm.restaurant_id=r.id WHERE cm.restaurant_id=? AND cm.mes_anio=? AND cm.client_id=?',[$restaurantId,$mes,$clientId]);

$equipos=Database::all("SELECT ae.*,(SELECT COUNT(*) FROM appcc_registros ar WHERE ar.equipo_id=ae.id AND ar.mes_anio=?) as total_registros,(SELECT COUNT(*) FROM appcc_registros ar WHERE ar.equipo_id=ae.id AND ar.mes_anio=? AND ar.estado='correcto') as correctos,(SELECT COUNT(*) FROM appcc_registros ar WHERE ar.equipo_id=ae.id AND ar.mes_anio=? AND ar.estado='incidencia') as incidencias FROM appcc_equipos ae WHERE ae.restaurant_id=? AND ae.activo=1 ORDER BY ae.tipo,ae.nombre",[$mes,$mes,$mes,$restaurantId]);

$registros=Database::all("SELECT ar.*,ae.nombre as equipo_nombre,ae.tipo as equipo_tipo,
    COALESCE(NULLIF(ar.firmado_por_nombre,''),CONCAT(u.first_name,' ',u.last_name),'-') as firmado_por_nombre_real,
    COALESCE(NULLIF(ar.validado_por_nombre,''),CONCAT(uv.first_name,' ',uv.last_name),'') as validado_por_nombre_real
    FROM appcc_registros ar 
    JOIN appcc_equipos ae ON ar.equipo_id=ae.id 
    LEFT JOIN users u ON ar.firmado_por_id=u.id
    LEFT JOIN users uv ON ar.validado_por_id=uv.id
    WHERE ar.restaurant_id=? AND ar.mes_anio=? AND ar.client_id=? 
    ORDER BY ae.tipo,ae.nombre,ar.fecha,ar.hora",[$restaurantId,$mes,$clientId]);

try{$emp=Database::get('SELECT * FROM superadmin_empresa ORDER BY id LIMIT 1');}catch(Exception $e){$emp=null;}
$emp=$emp??['company_name'=>'CookinUp Servicios Gastronomicos'];

try{$adminUser=Database::get("SELECT u.avatar_url,c.company_name as client_company,c.logo_url as client_logo FROM users u LEFT JOIN clients c ON u.client_id=c.id WHERE u.client_id=? AND u.role='admin' LIMIT 1",[$clientId]);}catch(Exception $e){$adminUser=null;}
$adminLogo=$adminUser?($adminUser['client_logo']??$adminUser['avatar_url']??''):'';
$adminCompany=$adminUser?($adminUser['client_company']??''):$emp['company_name'];

function xe($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function fDate($d){return $d?date('d/m/Y',strtotime($d)):'-';}
function fTime($t){return $t?substr($t,0,5):'-';}
// Obtener nombre del item con fallback a campos legacy
function getNombreItem($r, $tipo=''){
    // Primero intentar nombre_item (nuevo campo dedicado)
    if(!empty($r['nombre_item'])) return $r['nombre_item'];
    // Fallback: codigo_equipo (solo si no es un turno ni un número puro)
    $ce=$r['codigo_equipo']??'';
    if(!empty($ce)){
        // Si es un número puro (cantidad), no usarlo como nombre de producto
        if(is_numeric(str_replace([',','.',' ','kg','l','lt','g','ml'],'',$ce))) return '-';
        // Si es un turno (para cámaras/lavavajillas), no usarlo como nombre de zona
        if(in_array($ce,['Mañana','Tarde','Noche','mañana','tarde','noche'])) return '-';
        return $ce;
    }
    return '-';
}

// Celda de incidencia + acción correctora
function incidenciaCell($r){
    if($r['estado']==='no_aplica') return "<td colspan='2' style='color:#888;text-align:center'>N/A</td>";
    if($r['estado']==='correcto') return "<td style='color:#27ae60;font-weight:700'>✅ No</td><td style='color:#888'>—</td>";
    // Incidencia
    if($r['accion_correctora']){
        $fecha=$r['accion_fecha']?date('d/m/Y',strtotime($r['accion_fecha'])):'';
        return "<td style='color:#c0392b;font-weight:700'>❌ Sí</td><td style='color:#27ae60;font-size:7px'><strong>Resuelta:</strong> ".xe(substr($r['accion_correctora'],0,60)).($fecha?" ($fecha)":'')."</td>";
    }
    return "<td style='color:#c0392b;font-weight:700'>❌ Sí</td><td style='color:#c0392b;font-weight:700;font-size:7px'>⚠️ PENDIENTE DE RESOLUCIÓN</td>";
}

function firmadoCell($r){
    // Usar nombre real del JOIN con users, o el guardado en el registro
    $nombreFirmante=$r['firmado_por_nombre_real']??$r['firmado_por_nombre']??'';
    if(empty(trim($nombreFirmante))||trim($nombreFirmante)==='-') $nombreFirmante=$r['firmado_por_nombre']??'-';
    $v=xe($nombreFirmante?:'-');
    $nombreValidador=$r['validado_por_nombre_real']??$r['validado_por_nombre']??'';
    $val=$r['validado']?"<br><span style='color:#27ae60'>✓ ".xe($nombreValidador)."</span>":"<br><span style='color:#888'>Pendiente</span>";
    return "<td>$v$val</td>";
}

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$logoRestaurante=$rest['logo_url']??'';
$logoCliente=$adminLogo??'';
if(!empty($rest['business_client_id'])){
  try{$bc=Database::get('SELECT logo_url,name FROM business_clients WHERE id=?',[$rest['business_client_id']]);if($bc&&!empty($bc['logo_url']))$logoCliente=$bc['logo_url'];}catch(Exception $e){}
}
$mesLabel=date('F Y',strtotime($mes.'-01'));
$fechaHoy=date('d/m/Y');

// Agrupar registros por equipo
$regPorEquipo=[];
foreach($registros as $r){$regPorEquipo[$r['equipo_id']][]=$r;}

// Función que genera la tabla específica según tipo
function tablaEspecifica($tipo,$regs){
    if(empty($regs)) return "<p class='sin-registros'>Sin registros este mes</p>";
    $html='';
    switch($tipo){

        case 'anisakis':
            $html.="<table><thead><tr><th>Fecha</th><th>Hora</th><th>Especie / Producto</th><th>Proveedor</th><th>Nº Lote</th><th>Método tratamiento</th><th>Temp. (°C)</th><th>Tiempo</th><th>¿Parásitos visibles?</th><th>Incidencia</th><th>Acción correctora</th><th>Firmado / Validado</th></tr></thead><tbody>";
            foreach($regs as $r){
                $cls=$r['estado']==='incidencia'?'incidencia':'';
                // Nº Lote: viene de observaciones (nuevo) o de codigo_equipo legacy
                $loteAnisakis = !empty($r['observaciones']) && $r['observaciones'] !== '-' ? $r['observaciones'] : ($r['codigo_equipo'] ?? '-');
                // ¿Parásitos visibles? viene de verificado_por
                $parasitos = $r['verificado_por'] ?? '-';
                $parasitosHtml = (strpos($parasitos, 'No') !== false) ? "<span style='color:#27ae60;font-weight:700'>✅ No</span>" : (strpos($parasitos, 'Sí') !== false || strpos($parasitos, 'Si') !== false ? "<span style='color:#c0392b;font-weight:700'>❌ Sí</span>" : xe($parasitos));
                $html.="<tr class='$cls'><td>".fDate($r['fecha'])."</td><td>".fTime($r['hora'])."</td><td>".xe(getNombreItem($r))."</td><td>".xe($r['producto_limpieza']??'-')."</td><td>".xe($loteAnisakis)."</td><td>".xe($r['metodo_limpieza']??'-')."</td><td>".($r['temperatura']!==null?$r['temperatura'].'°C':'-')."</td><td>".($r['valor_numerico']!==null?$r['valor_numerico'].' h':'-')."</td><td>$parasitosHtml</td>".incidenciaCell($r).firmadoCell($r)."</tr>";
                if($r['observaciones']) $html.="<tr class='obs'><td colspan='11'><em>Obs:</em> ".xe(substr($r['observaciones'],0,120))."</td></tr>";
            }
            $html.="</tbody></table>";
            break;

        case 'recepcion':
            $html.="<table><thead><tr><th>Fecha</th><th>Hora</th><th>Producto</th><th>Proveedor</th><th>Temp. recepción</th><th>Estado envase</th><th>Etiquetado</th><th>Conformidad</th><th>Incidencia</th><th>Acción correctora</th><th>Firmado / Validado</th></tr></thead><tbody>";
            foreach($regs as $r){
                $cls=$r['estado']==='incidencia'?'incidencia':'';
                $tempColor=($r['temperatura']!==null&&floatval($r['temperatura'])>5)?'color:#c0392b':'color:#27ae60';
                $html.="<tr class='$cls'><td>".fDate($r['fecha'])."</td><td>".fTime($r['hora'])."</td><td>".xe(getNombreItem($r))."</td><td>".xe($r['producto_limpieza']??'-')."</td><td style='$tempColor'>".($r['temperatura']!==null?$r['temperatura'].'°C':'-')."</td><td>".xe($r['metodo_limpieza']??'-')."</td><td>".xe($r['verificado_por']??'-')."</td><td>".xe(substr($r['observaciones']??'-',0,30))."</td>".incidenciaCell($r).firmadoCell($r)."</tr>";
            }
            $html.="</tbody></table>";
            break;

        case 'abatidor':
            $html.="<table><thead><tr><th>Fecha</th><th>Turno</th><th>Producto abatido</th><th>Hora entrada</th><th>Temp. entrada (°C)</th><th>Hora salida</th><th>Temp. salida (°C)</th><th>¿Conforme?</th><th>Incidencia</th><th>Acción correctora</th><th>Firmado / Validado</th></tr></thead><tbody>";
            foreach($regs as $r){
                $cls=$r['estado']==='incidencia'?'incidencia':'';
                $tSalida=floatval($r['valor_numerico']??999);
                $salidaOk=$tSalida<=10;
                $salidaColor=$salidaOk?'color:#27ae60':'color:#c0392b';
                // Producto abatido: viene de nombre_item (nuevo) o de observaciones (legacy)
                $productoAbatido = !empty($r['nombre_item']) ? $r['nombre_item'] : (!empty($r['observaciones']) ? $r['observaciones'] : '-');
                $html.="<tr class='$cls'><td>".fDate($r['fecha'])."</td><td>".xe($r['codigo_equipo']??'-')."</td><td>".xe($productoAbatido)."</td><td>".xe($r['producto_limpieza']??'-')."</td><td>".($r['temperatura']!==null?$r['temperatura'].'°C':'-')."</td><td>".xe($r['metodo_limpieza']??'-')."</td><td style='$salidaColor'>".($r['valor_numerico']!==null?$r['valor_numerico'].'°C':'-')."</td><td>".($salidaOk?'✅ Sí':'❌ No')."</td>".incidenciaCell($r).firmadoCell($r)."</tr>";
            }
            $html.="</tbody></table>";
            break;

        case 'trazabilidad':
            $html.="<table><thead><tr><th>Fecha</th><th>Hora</th><th>Producto</th><th>Proveedor</th><th>Nº Albarán / Lote</th><th>Cantidad</th><th>Temp. recepción</th><th>Conformidad</th><th>Incidencia</th><th>Acción correctora</th><th>Firmado / Validado</th></tr></thead><tbody>";
            foreach($regs as $r){
                $cls=$r['estado']==='incidencia'?'incidencia':'';
                $tempColor=($r['temperatura']!==null&&floatval($r['temperatura'])>5)?'color:#c0392b':'color:#27ae60';
                // Extraer cantidad de observaciones si existe [Cantidad: X]
                $obs = $r['observaciones']??'';
                $cantidad = '-';
                if(preg_match('/\[Cantidad:\s*([^\]]+)\]/', $obs, $m)) {
                    $cantidad = trim($m[1]);
                    $obs = trim(preg_replace('/\[Cantidad:\s*[^\]]+\]\s*/', '', $obs));
                }
                $html.="<tr class='$cls'><td>".fDate($r['fecha'])."</td><td>".fTime($r['hora'])."</td><td>".xe(getNombreItem($r))."</td><td>".xe($r['producto_limpieza']??'-')."</td><td>".xe($r['metodo_limpieza']??'-')."</td><td>".xe($cantidad)."</td><td style='$tempColor'>".($r['temperatura']!==null?$r['temperatura'].'°C':'-')."</td><td>".xe($r['verificado_por']??'-')."</td>".incidenciaCell($r).firmadoCell($r)."</tr>";
                if($obs) $html.="<tr class='obs'><td colspan='10'><em>Obs:</em> ".xe(substr($obs,0,80))."</td></tr>";
            }
            $html.="</tbody></table>";
            break;

        case 'produccion':
            $html.="<table><thead><tr><th>Fecha</th><th>Turno</th><th>Producto fabricado</th><th>Lote final</th><th>Cantidad</th><th>Fecha caducidad</th><th>Materias primas / Lotes</th><th>PCC</th><th>Incidencia</th><th>Acción correctora</th><th>Firmado / Validado</th></tr></thead><tbody>";
            foreach($regs as $r){
                $cls=$r['estado']==='incidencia'?'incidencia':'';
                // produccion: nombre_item=producto fabricado, codigo_equipo=lote, producto_limpieza=cantidad, metodo_limpieza=fecha caducidad, verificado_por=turno, temperatura=materias primas, valor_numerico=PCC
                $html.="<tr class='$cls'><td>".fDate($r['fecha'])."</td><td>".xe($r['verificado_por']??'-')."</td><td>".xe($r['nombre_item']??$r['codigo_equipo']??'-')."</td><td>".xe($r['metodo_limpieza']??'-')."</td><td>".xe($r['producto_limpieza']??'-')."</td><td>".xe($r['observaciones']??'-')."</td><td style='font-size:7px'>".xe(substr($r['temperatura']??'-',0,80))."</td><td style='font-size:7px'>".xe(substr($r['valor_numerico']??'-',0,80))."</td>".incidenciaCell($r).firmadoCell($r)."</tr>";
            }
            $html.="</tbody></table>";
            break;

        case 'superficie':
        case 'utensilio':
            $label=$tipo==='superficie'?'Superficie / Zona':'Equipo / Utensilio';
            $html.="<table><thead><tr><th>Fecha</th><th>Hora</th><th>$label</th><th>Producto limpieza</th><th>Método</th><th>¿Conforme?</th><th>Verificado por</th><th>Incidencia</th><th>Acción correctora</th><th>Firmado / Validado</th></tr></thead><tbody>";
            foreach($regs as $r){
                $cls=$r['estado']==='incidencia'?'incidencia':'';
                $conforme=$r['estado']==='correcto';
                $html.="<tr class='$cls'><td>".fDate($r['fecha'])."</td><td>".fTime($r['hora'])."</td><td>".xe(getNombreItem($r))."</td><td>".xe($r['producto_limpieza']??'-')."</td><td>".xe($r['metodo_limpieza']??'-')."</td><td>".($conforme?'✅ Sí':'❌ No')."</td><td>".xe($r['verificado_por']??'-')."</td>".incidenciaCell($r).firmadoCell($r)."</tr>";
                if($r['observaciones']) $html.="<tr class='obs'><td colspan='10'><em>Obs:</em> ".xe(substr($r['observaciones'],0,120))."</td></tr>";
            }
            $html.="</tbody></table>";
            break;

        case 'personal':
            $html.="<table><thead><tr><th>Fecha</th><th>Formador</th><th>Lugar</th><th>Contenido formación</th><th>Asistentes</th><th>Incidencia</th><th>Acción correctora</th><th>Firmado / Validado</th></tr></thead><tbody>";
            foreach($regs as $r){
                $cls=$r['estado']==='incidencia'?'incidencia':'';
                $html.="<tr class='$cls'><td>".fDate($r['fecha'])."</td><td>".xe($r['producto_limpieza']??'-')."</td><td>".xe($r['metodo_limpieza']??'-')."</td><td style='font-size:7px'>".xe(substr($r['codigo_equipo']??'-',0,80))."</td><td style='font-size:7px'>".xe(substr($r['observaciones']??'-',0,100))."</td>".incidenciaCell($r).firmadoCell($r)."</tr>";
            }
            $html.="</tbody></table>";
            break;

        case 'plaga':
            $html.="<table><thead><tr><th>Fecha</th><th>Hora</th><th>Trampas / Cebos OK</th><th>Ausencia evidencias</th><th>Empresa control</th><th>¿Conforme?</th><th>Incidencia</th><th>Acción correctora</th><th>Firmado / Validado</th></tr></thead><tbody>";
            foreach($regs as $r){
                $cls=$r['estado']==='incidencia'?'incidencia':'';
                $conforme=$r['estado']==='correcto';
                $html.="<tr class='$cls'><td>".fDate($r['fecha'])."</td><td>".fTime($r['hora'])."</td><td>".xe(getNombreItem($r))."</td><td>".xe($r['producto_limpieza']??'-')."</td><td>".xe($r['metodo_limpieza']??'-')."</td><td>".($conforme?'✅ Sí':'❌ No')."</td>".incidenciaCell($r).firmadoCell($r)."</tr>";
                if($r['observaciones']) $html.="<tr class='obs'><td colspan='9'><em>Obs:</em> ".xe(substr($r['observaciones'],0,120))."</td></tr>";
            }
            $html.="</tbody></table>";
            break;

        case 'desinfeccion_verduras':
            $html.="<table><thead><tr><th>Fecha</th><th>Hora</th><th>Productos desinfectados</th><th>Producto desinfectante</th><th>Concentración (ppm)</th><th>Tiempo inmersión</th><th>Aclarado</th><th>¿Conforme?</th><th>Incidencia</th><th>Acción correctora</th><th>Firmado / Validado</th></tr></thead><tbody>";
            foreach($regs as $r){
                $cls=$r['estado']==='incidencia'?'incidencia':'';
                $ppm=floatval($r['temperatura']??0);
                $ppmOk=$ppm>=50&&$ppm<=100;
                $ppmColor=$ppmOk?'color:#27ae60':'color:#c0392b';
                $conforme=$r['estado']==='correcto';
                $html.="<tr class='$cls'><td>".fDate($r['fecha'])."</td><td>".fTime($r['hora'])."</td><td>".xe(getNombreItem($r))."</td><td>".xe($r['producto_limpieza']??'-')."</td><td style='$ppmColor'>".($r['temperatura']!==null?$r['temperatura'].' ppm':'-')."</td><td>".($r['valor_numerico']!==null?$r['valor_numerico'].' min':'-')."</td><td>".xe($r['metodo_limpieza']??'-')."</td><td>".($conforme?'✅ Sí':'❌ No')."</td>".incidenciaCell($r).firmadoCell($r)."</tr>";
                if($r['observaciones']) $html.="<tr class='obs'><td colspan='11'><em>Obs:</em> ".xe(substr($r['observaciones'],0,120))."</td></tr>";
            }
            $html.="</tbody></table>";
            break;

        case 'agua_cloro':
        case 'agua':
            $html.="<table><thead><tr><th>Fecha</th><th>Hora</th><th>Punto de medición</th><th>Cloro residual (mg/L)</th><th>pH</th><th>¿Conforme?</th><th>Incidencia</th><th>Acción correctora</th><th>Firmado / Validado</th></tr></thead><tbody>";
            foreach($regs as $r){
                $cls=$r['estado']==='incidencia'?'incidencia':'';
                $cloro=floatval($r['valor_numerico']??0);
                $cloroOk=$cloro>=0.2&&$cloro<=1.0;
                $cloroColor=$cloroOk?'color:#27ae60':'color:#c0392b';
                $conforme=$r['estado']==='correcto';
                $html.="<tr class='$cls'><td>".fDate($r['fecha'])."</td><td>".fTime($r['hora'])."</td><td>".xe(getNombreItem($r))."</td><td style='$cloroColor'>".($r['valor_numerico']!==null?$r['valor_numerico'].' mg/L':'-')."</td><td>".($r['temperatura']!==null?$r['temperatura']:'-')."</td><td>".($conforme?'✅ Sí':'❌ No')."</td>".incidenciaCell($r).firmadoCell($r)."</tr>";
                if($r['observaciones']) $html.="<tr class='obs'><td colspan='9'><em>Obs:</em> ".xe(substr($r['observaciones'],0,120))."</td></tr>";
            }
            $html.="</tbody></table>";
            break;

        case 'lavavajillas':
            $html.="<table><thead><tr><th>Fecha</th><th>Hora</th><th>Turno</th><th>Temp. lavado (°C)</th><th>Temp. aclarado (°C)</th><th>Producto</th><th>¿Conforme?</th><th>Incidencia</th><th>Acción correctora</th><th>Firmado / Validado</th></tr></thead><tbody>";
            foreach($regs as $r){
                $cls=$r['estado']==='incidencia'?'incidencia':'';
                $tLav=floatval($r['temperatura']??0);
                $tAcl=floatval($r['valor_numerico']??0);
                $lavOk=$tLav>=55;$aclOk=$tAcl>=82;
                $lavColor=$lavOk?'color:#27ae60':'color:#c0392b';
                $aclColor=$aclOk?'color:#27ae60':'color:#c0392b';
                $conforme=$r['estado']==='correcto';
                // Turno: viene de codigo_equipo (Mañana/Tarde/Noche)
                $turnoLav = !empty($r['codigo_equipo']) ? $r['codigo_equipo'] : (!empty($r['nombre_item']) ? $r['nombre_item'] : '-');
                $html.="<tr class='$cls'><td>".fDate($r['fecha'])."</td><td>".fTime($r['hora'])."</td><td>".xe($turnoLav)."</td><td style='$lavColor'>".($r['temperatura']!==null?$r['temperatura'].'°C':'-')."</td><td style='$aclColor'>".($r['valor_numerico']!==null?$r['valor_numerico'].'°C':'-')."</td><td>".xe($r['producto_limpieza']??'-')."</td><td>".($conforme?'✅ Sí':'❌ No')."</td>".incidenciaCell($r).firmadoCell($r)."</tr>";
                if($r['observaciones']) $html.="<tr class='obs'><td colspan='10'><em>Obs:</em> ".xe(substr($r['observaciones'],0,80))."</td></tr>";
            }
            $html.="</tbody></table>";
            break;

        case 'aceite':
            $html.="<table><thead><tr><th>Fecha</th><th>Hora</th><th>Turno</th><th>Método</th><th>Temperatura (°C)</th><th>Compuestos polares (%)</th><th>¿Conforme?</th><th>Incidencia</th><th>Acción correctora</th><th>Observaciones</th><th>Firmado / Validado</th></tr></thead><tbody>";
            foreach($regs as $r){
                $cls=$r['estado']==='incidencia'?'incidencia':'';
                // Detectar método: 'Observación visual' o 'Medidor digital' guardado en metodo_limpieza
                $metodo=$r['metodo_limpieza']??'';
                $esVisual=stripos($metodo,'visual')!==false;
                $esMedidor=!$esVisual;
                $metodoLabel=$esVisual?'👁️ Visual':'📊 Medidor';
                $metodoColor=$esVisual?'color:#e67e22':'color:#2980b9';
                
                if($esMedidor){
                    // Medición digital: mostrar temperatura y polares con colores
                    $temp=floatval($r['temperatura']??0);
                    $polares=floatval($r['valor_numerico']??0);
                    $tempOk=$r['temperatura']===null||$temp<=180;
                    $polaresOk=$r['valor_numerico']===null||$polares<=25;
                    $tempColor=$tempOk?'color:#27ae60':'color:#c0392b';
                    $polaresColor=$polaresOk?'color:#27ae60':'color:#c0392b';
                    $tempCell=$r['temperatura']!==null?"<span style='$tempColor;font-weight:700'>".$r['temperatura']."°C</span>":'-';
                    $polaresCell=$r['valor_numerico']!==null?"<span style='$polaresColor;font-weight:700'>".$r['valor_numerico']."%</span>":'-';
                }else{
                    // Observación visual: mostrar resumen de observaciones
                    $tempCell='-';
                    $polaresCell='-';
                }
                
                $conforme=$r['estado']==='correcto';
                $obs=xe(substr($r['observaciones']??'',0,50));
                
                $html.="<tr class='$cls'>
                    <td>".fDate($r['fecha'])."</td>
                    <td>".fTime($r['hora'])."</td>
                    <td>".xe(getNombreItem($r))."</td>
                    <td style='$metodoColor;font-weight:600;font-size:8px'>$metodoLabel</td>
                    <td>$tempCell</td>
                    <td>$polaresCell</td>
                    <td>".($conforme?'✅ Sí':'❌ No')."</td>
                    ".incidenciaCell($r)."
                    <td style='font-size:8px'>$obs</td>
                    ".firmadoCell($r)."
                </tr>";
            }
            $html.="</tbody></table>";
            break;

        // Tabla genérica para el resto (cámaras, freidoras, etc.)
        default:
            $html.="<table><thead><tr><th>Fecha</th><th>Hora</th><th>Turno / Zona</th><th>Temperatura / Valor</th><th>Estado</th><th>Incidencia</th><th>Acción correctora</th><th>Observaciones</th><th>Firmado / Validado</th></tr></thead><tbody>";
            foreach($regs as $r){
                $cls=$r['estado']==='incidencia'?'incidencia':'';
                $estColor=$r['estado']==='correcto'?'#27ae60':($r['estado']==='incidencia'?'#c0392b':'#888');
                $valor=$r['temperatura']!==null?$r['temperatura'].'°C':($r['valor_numerico']!==null?$r['valor_numerico']:'—');
                $html.="<tr class='$cls'><td>".fDate($r['fecha'])."</td><td>".fTime($r['hora'])."</td><td>".xe($r['codigo_equipo']??'-')."</td><td>$valor</td><td><span style='color:$estColor;font-weight:700'>".xe($r['estado'])."</span></td>".incidenciaCell($r)."<td>".xe(substr($r['observaciones']??'',0,40))."</td>".firmadoCell($r)."</tr>";
            }
            $html.="</tbody></table>";
            break;
    }
    return $html;
}

// HTML de equipos
$equiposHtml='';
foreach($equipos as $eq){
    $regs=$regPorEquipo[$eq['id']]??[];
    $pct=$eq['total_registros']>0?round($eq['correctos']/$eq['total_registros']*100):0;
    $color=$pct>=90?'#27ae60':($pct>=70?'#f39c12':'#c0392b');
    $equiposHtml.="<div class='equipo-section'>
        <div class='equipo-header'>
            <span class='equipo-nombre'>".xe($eq['nombre'])."</span>
            <span class='equipo-tipo'>".xe($eq['tipo'])."</span>
            <span class='equipo-stats' style='color:$color'>$pct% cumplimiento ({$eq['correctos']}/{$eq['total_registros']})</span>
        </div>";
    $equiposHtml.=tablaEspecifica($eq['tipo'],$regs);
    $equiposHtml.="</div>";
}

$totalReg=count($registros);
$totalCorrectos=count(array_filter($registros,fn($r)=>$r['estado']==='correcto'));
$totalIncidencias=count(array_filter($registros,fn($r)=>$r['estado']==='incidencia'));
$totalPendientes=count(array_filter($registros,fn($r)=>$r['estado']==='incidencia'&&!$r['accion_correctora']));
$pctGlobal=$totalReg>0?round($totalCorrectos/$totalReg*100):0;

header('Content-Type: text/html; charset=UTF-8');
?>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Registros APPCC - <?=xe($rest['name'])?> - <?=$mesLabel?></title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,Helvetica,sans-serif;font-size:9px;color:#1a1a1a;background:#fff;padding:16px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c0392b;padding-bottom:10px;margin-bottom:14px;}
.header-left{display:flex;align-items:center;gap:10px;}
.header-left img{height:36px;object-fit:contain;}
.header-right{text-align:right;}
.header-right h1{font-size:14px;font-weight:700;color:#c0392b;}
.header-right h2{font-size:11px;font-weight:700;}
.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:14px;}
.kpi{background:#f9f6f3;border-radius:6px;padding:8px;text-align:center;}
.kpi .val{font-size:16px;font-weight:700;}
.kpi .lbl{font-size:7px;color:#888;text-transform:uppercase;}
.equipo-section{margin-bottom:16px;border:1px solid #e0e0e0;border-radius:6px;overflow:hidden;page-break-inside:avoid;}
.equipo-header{background:#1a1a1a;color:#fff;display:flex;align-items:center;gap:8px;padding:5px 8px;font-size:9px;}
.equipo-nombre{font-weight:700;flex:1;}
.equipo-tipo{background:#c0392b;padding:1px 6px;border-radius:3px;font-size:8px;}
.equipo-stats{font-size:9px;font-weight:700;}
table{width:100%;border-collapse:collapse;font-size:8px;}
th{background:#333;color:#fff;padding:3px 5px;text-align:left;font-size:7.5px;}
td{padding:3px 5px;border-bottom:1px solid #f0f0f0;vertical-align:top;}
tr.incidencia td{background:#fff5f5;}
tr.obs td{background:#fffbf0;font-size:7px;color:#856404;font-style:italic;}
.sin-registros{padding:8px;color:#888;font-style:italic;font-size:8px;}
.footer{margin-top:12px;border-top:1px solid #eee;padding-top:6px;display:flex;justify-content:space-between;font-size:7px;color:#aaa;}
.footer img{height:14px;opacity:0.5;}
.cierre-info{background:#f0f7ff;border-radius:6px;padding:8px;margin-bottom:12px;font-size:8px;}
.alerta-pendiente{background:#fff3cd;border:1px solid #ffc107;border-radius:6px;padding:8px;margin-bottom:12px;font-size:8px;color:#856404;}
@media print{.equipo-section{page-break-inside:avoid;}}
</style>
</head>
<body>
<div class="header">
  <div class="header-left">
    <?php if($logoRestaurante):?><img src="<?=xe($logoRestaurante)?>" onerror="this.style.display='none'"><?php endif;?>
    <?php if($logoCliente):?><img src="<?=xe($logoCliente)?>" onerror="this.style.display='none'"><?php endif;?>
    <?php if(!$logoRestaurante&&!$logoCliente):?><img src="<?=$logoSymbio?>" onerror="this.style.display='none'"><?php endif;?>
  </div>
  <div class="header-right">
    <h1>REGISTROS DE CONTROL APPCC</h1>
    <h2><?=xe($rest['name'])?> &nbsp;|&nbsp; <?=$mesLabel?></h2>
    <p style="font-size:8px;color:#666;"><?=xe($adminCompany)?> | Generado: <?=$fechaHoy?></p>
  </div>
</div>

<div class="kpis">
  <div class="kpi"><div class="val"><?=$totalReg?></div><div class="lbl">Total registros</div></div>
  <div class="kpi"><div class="val" style="color:#27ae60"><?=$totalCorrectos?></div><div class="lbl">Correctos</div></div>
  <div class="kpi"><div class="val" style="color:#c0392b"><?=$totalIncidencias?></div><div class="lbl">Incidencias</div></div>
  <div class="kpi"><div class="val" style="color:<?=$totalPendientes>0?'#c0392b':'#27ae60'?>"><?=$totalPendientes?></div><div class="lbl">Pendientes resolución</div></div>
  <div class="kpi"><div class="val" style="color:<?=$pctGlobal>=90?'#27ae60':($pctGlobal>=70?'#f39c12':'#c0392b')?>"><?=$pctGlobal?>%</div><div class="lbl">Cumplimiento</div></div>
</div>

<?php if($totalPendientes>0):?>
<div class="alerta-pendiente">
  ⚠️ <strong>Atención:</strong> Hay <?=$totalPendientes?> incidencia(s) pendiente(s) de resolución. Deben resolverse antes de presentar este informe a la inspección sanitaria.
</div>
<?php endif;?>

<?php if($cierre):?>
<div class="cierre-info">
  <strong>Mes cerrado</strong> por <?=xe($cierre['cerrado_por_nombre'])?> el <?=date('d/m/Y H:i',strtotime($cierre['cerrado_at']))?>
  <?php if($cierre['notas']):?> &nbsp;|&nbsp; <?=xe($cierre['notas'])?><?php endif;?>
</div>
<?php endif;?>

<?=$equiposHtml?>

<div class="footer">
  <span>SYMBIO by CookinUp &nbsp;|&nbsp; Registros APPCC: <?=xe($rest['name'])?> &nbsp;|&nbsp; <?=$mesLabel?> &nbsp;|&nbsp; Normativa: CE 852/2004 · RD 3484/2000 · CE 178/2002</span>
  <img src="<?=$logoSymbio?>" onerror="this.style.display='none'">
</div>
</body>
</html>
