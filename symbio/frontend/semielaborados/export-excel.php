<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);
$restaurantId=(int)($_GET['restaurant_id']??(!empty($user['restaurantId'])?(int)$user['restaurantId']:0));
if(!$restaurantId)Response::error('Restaurante requerido',400);

// Consolidar por nombre+ubicación para evitar duplicados
$rawStock=Database::all("SELECT ss.*,br.name as recipe_name,br.net_unit as recipe_unit,DATEDIFF(ss.fecha_caducidad,CURDATE()) as dias_caducidad FROM semielaborados_stock ss LEFT JOIN base_recipes br ON ss.base_recipe_id=br.id WHERE ss.restaurant_id=? AND ss.client_id=? AND ss.is_active=1 ORDER BY ss.ubicacion,ss.nombre",[$restaurantId,$clientId]);
// Consolidar duplicados (mismo nombre + misma ubicación)
$stockMap=[];
foreach($rawStock as $s){
    $key=$s['nombre'].'|'.$s['ubicacion'];
    if(!isset($stockMap[$key])){
        $stockMap[$key]=$s;
    }else{
        // Sumar cantidades, mantener la caducidad más próxima
        $stockMap[$key]['cantidad_disponible']+=(float)$s['cantidad_disponible'];
        if($s['fecha_caducidad']&&(!$stockMap[$key]['fecha_caducidad']||$s['fecha_caducidad']<$stockMap[$key]['fecha_caducidad'])){
            $stockMap[$key]['fecha_caducidad']=$s['fecha_caducidad'];
            $stockMap[$key]['dias_caducidad']=$s['dias_caducidad'];
        }
    }
}
$stock=array_values($stockMap);

// Calcular valor económico
$totalValor=0;$totalCantidad=0;
foreach($stock as $idx => $s){
    $recipe=Database::get('SELECT net_cost_per_unit,total_cost,net_quantity FROM base_recipes WHERE id=?',[$s['base_recipe_id']]);
    $coste=(float)($recipe['net_cost_per_unit']??0);
    if($coste<=0&&(float)($recipe['net_quantity']??0)>0)$coste=(float)($recipe['total_cost']??0)/(float)$recipe['net_quantity'];
    $stock[$idx]['coste_por_unidad']=round($coste,4);
    $stock[$idx]['valor_total']=round($coste*(float)$s['cantidad_disponible'],2);
    $totalValor+=$stock[$idx]['valor_total'];
    $totalCantidad+=(float)$s['cantidad_disponible'];
}

$ubLabels=['camara'=>'Cámara','congelador'=>'Congelador','almacen_seco'=>'Almacén Seco'];

// Generar XLSX
$tmpDir=sys_get_temp_dir().'/xlsx_semi_'.uniqid();
mkdir($tmpDir);mkdir($tmpDir.'/_rels');mkdir($tmpDir.'/xl');
mkdir($tmpDir.'/xl/worksheets');mkdir($tmpDir.'/xl/_rels');

$stylesXml='<?xml version="1.0" encoding="UTF-8"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="#,##0.000"/>
    <numFmt numFmtId="165" formatCode="#,##0.00\ &quot;€&quot;"/>
  </numFmts>
  <fonts count="3">
    <font><sz val="10"/><name val="Arial"/></font>
    <font><b/><sz val="10"/><name val="Arial"/><color rgb="FFFFFFFF"/></font>
    <font><b/><sz val="10"/><name val="Arial"/></font>
  </fonts>
  <fills count="6">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1A1A1A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFD9E1F2"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2EFDA"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF5F0EB"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"><color rgb="FFD0D0D0"/></left><right style="thin"><color rgb="FFD0D0D0"/></right><top style="thin"><color rgb="FFD0D0D0"/></top><bottom style="thin"><color rgb="FFD0D0D0"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="7">
    <xf numFmtId="0"   fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
    <xf numFmtId="0"   fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment horizontal="center"/></xf>
    <xf numFmtId="0"   fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="2" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0"   fontId="2" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
  </cellXfs>
</styleSheet>';

function xes($v){return htmlspecialchars((string)$v,ENT_XML1,'UTF-8');}
function cellS($ref,$val,$style=0,$type='auto'){
    if($type==='auto'){$type=is_numeric($val)&&$val!==''?'n':'s';}
    $s=$style>0?" s=\"$style\"":'';
    if($type==='n')return "<c r=\"$ref\"$s><v>".xes($val)."</v></c>";
    return "<c r=\"$ref\"$s t=\"inlineStr\"><is><t>".xes($val)."</t></is></c>";
}
function colL($n){$n++;$l='';while($n>0){$n--;$l=chr(65+($n%26)).$l;$n=intdiv($n,26);}return $l;}

// Construir hoja
$rows=[];
// Cabecera
$rows[]=[[' INVENTARIO DE SEMIELABORADOS',1,'s'],[' ',1,'s'],[' ',1,'s'],[' ',1,'s'],[' ',1,'s'],[' ',1,'s'],[' ',1,'s'],[' ',1,'s']];
$rows[]=[];
$rows[]=[['Producto',2,'s'],['Ubicación',2,'s'],['Cantidad',2,'s'],['Unidad',2,'s'],['Coste/ud.',2,'s'],['Valor total',2,'s'],['Cad. (días)',2,'s'],['Fecha cad.',2,'s']];

$currentUb='';$ubTotal=0;$ubCant=0;
foreach($stock as $s){
    $ub=$s['ubicacion']??'camara';
    if($ub!==$currentUb){
        if($currentUb!==''){
            $rows[]=[[$ubLabels[$currentUb].' — Subtotal',6,'s'],['',6,'s'],[$ubCant,6,'n'],['',6,'s'],['',6,'s'],[$ubTotal,5,'n'],['',6,'s'],['',6,'s']];
            $rows[]=[];
            $ubTotal=0;$ubCant=0;
        }
        $currentUb=$ub;
    }
    $diasCad=$s['dias_caducidad']!==null?(int)$s['dias_caducidad']:null;
    $rows[]=[
        [xes($s['nombre']),0,'s'],
        [xes($ubLabels[$ub]??$ub),0,'s'],
        [(float)$s['cantidad_disponible'],3,'n'],
        [xes($s['unidad']),0,'s'],
        [(float)$s['coste_por_unidad'],4,'n'],
        [(float)$s['valor_total'],4,'n'],
        [$diasCad!==null?$diasCad:'—',0,$diasCad!==null?'n':'s'],
        [$s['fecha_caducidad']?date('d/m/Y',strtotime($s['fecha_caducidad'])):'—',0,'s'],
    ];
    $ubTotal+=$s['valor_total'];$ubCant+=(float)$s['cantidad_disponible'];
}
if($currentUb!==''){
    $rows[]=[[$ubLabels[$currentUb].' — Subtotal',6,'s'],['',6,'s'],[$ubCant,6,'n'],['',6,'s'],['',6,'s'],[$ubTotal,5,'n'],['',6,'s'],['',6,'s']];
}
$rows[]=[];
$rows[]=[['TOTAL INVENTARIO',6,'s'],['',6,'s'],[$totalCantidad,6,'n'],['',6,'s'],['',6,'s'],[$totalValor,5,'n'],['',6,'s'],['',6,'s']];

// Generar XML de la hoja
$ws='<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
$ws.='<cols><col min="1" max="1" width="35" customWidth="1"/><col min="2" max="2" width="14" customWidth="1"/><col min="3" max="3" width="12" customWidth="1"/><col min="4" max="4" width="8" customWidth="1"/><col min="5" max="5" width="12" customWidth="1"/><col min="6" max="6" width="14" customWidth="1"/><col min="7" max="7" width="10" customWidth="1"/><col min="8" max="8" width="12" customWidth="1"/></cols>';
$ws.='<sheetData>';
foreach($rows as $ri=>$row){
    if(empty($row)){$ws.='<row r="'.($ri+1).'"></row>';continue;}
    $ws.='<row r="'.($ri+1).'">';
    foreach($row as $ci=>$cell){
        $ref=colL($ci).($ri+1);
        if(is_array($cell)){[$val,$style,$type]=$cell;$ws.=cellS($ref,$val,$style,$type);}
        else{$ws.=cellS($ref,$cell,0,'auto');}
    }
    $ws.='</row>';
}
$ws.='</sheetData></worksheet>';

// Archivos XLSX
file_put_contents($tmpDir.'/[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
file_put_contents($tmpDir.'/_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
file_put_contents($tmpDir.'/xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
file_put_contents($tmpDir.'/xl/workbook.xml','<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Inventario" sheetId="1" r:id="rId1"/></sheets></workbook>');
file_put_contents($tmpDir.'/xl/styles.xml',$stylesXml);
file_put_contents($tmpDir.'/xl/worksheets/sheet1.xml',$ws);

$xlsxFile=sys_get_temp_dir().'/inventario_'.time().'.xlsx';
$zip=new ZipArchive();$zip->open($xlsxFile,ZipArchive::CREATE|ZipArchive::OVERWRITE);
$files=new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tmpDir),RecursiveIteratorIterator::LEAVES_ONLY);
foreach($files as $file){if(!$file->isDir()){$fp=$file->getRealPath();$rp=substr($fp,strlen($tmpDir)+1);$zip->addFile($fp,$rp);}}
$zip->close();

// Limpiar tmp
array_map('unlink',glob($tmpDir.'/xl/worksheets/*.xml'));
array_map('unlink',glob($tmpDir.'/xl/_rels/*.rels'));
array_map('unlink',glob($tmpDir.'/_rels/*.rels'));
array_map('unlink',glob($tmpDir.'/xl/*.xml'));
array_map('unlink',glob($tmpDir.'/*.xml'));
@rmdir($tmpDir.'/xl/worksheets');@rmdir($tmpDir.'/xl/_rels');@rmdir($tmpDir.'/xl');@rmdir($tmpDir.'/_rels');@rmdir($tmpDir);

header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
header('Content-Disposition: attachment; filename="Inventario_Semielaborados_'.date('Y-m-d').'.xlsx"');
header('Content-Length: '.filesize($xlsxFile));
readfile($xlsxFile);unlink($xlsxFile);
