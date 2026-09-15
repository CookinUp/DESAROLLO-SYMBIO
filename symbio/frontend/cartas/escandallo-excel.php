<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);$isSA=$user['role']==='superadmin';
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);

$carta=$isSA?Database::get('SELECT * FROM cartas WHERE id=? AND is_active=1',[$cartaId]):Database::get('SELECT * FROM cartas WHERE id=? AND client_id=? AND is_active=1',[$cartaId,$clientId]);
if(!$carta)Response::notFound('Carta no encontrada');

$fichas=Database::all("SELECT cf.ficha_id,ft.name as ficha_name,ft.portions,ft.total_cost,ft.cost_per_portion,ft.pvp,ft.pvp_with_vat,ft.ratio_cost_income,ft.vat_rate,p.name as partida_name FROM carta_fichas cf JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id LEFT JOIN partidas p ON ft.partida_id=p.id WHERE cf.carta_id=? AND cf.is_active=1 ORDER BY p.name,ft.name",[$cartaId]);

function xe($v){return htmlspecialchars((string)$v,ENT_XML1,'UTF-8');}
function n2($v){return round((float)$v,2);}
function n4($v){return round((float)$v,4);}

// ─── ESTILOS ────────────────────────────────────────────────────────────────
// Índices de numFmt personalizados (>163)
// 164 = #,##0.00 €
// Índices de cellXfs:
//  0 = normal
//  1 = cabecera (negrita, fondo azul oscuro, texto blanco)
//  2 = cabecera sección (negrita, fondo gris claro)
//  3 = moneda normal  (#,##0.00 €)
//  4 = moneda COSTE   (negrita, fondo verde claro, #,##0.00 €)
//  5 = moneda PVP     (negrita, fondo rojo claro, texto rojo oscuro, #,##0.00 €)
//  6 = moneda PVP+IVA (negrita, fondo naranja claro, #,##0.00 €)
//  7 = food cost %    (negrita, fondo amarillo, #,##0.00%)
//  8 = número normal  (#,##0.00)
//  9 = total fila     (negrita, borde superior)
// 10 = título carta   (negrita, grande, fondo azul oscuro, texto blanco)

$stylesXml = '<?xml version="1.0" encoding="UTF-8"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="3">
    <numFmt numFmtId="164" formatCode="#,##0.00\ &quot;€&quot;"/>
    <numFmt numFmtId="165" formatCode="#,##0.00"/>
    <numFmt numFmtId="166" formatCode="0.00&quot;%&quot;"/>
  </numFmts>
  <fonts count="5">
    <font><sz val="10"/><name val="Arial"/><color rgb="FF000000"/></font>
    <font><b/><sz val="10"/><name val="Arial"/><color rgb="FFFFFFFF"/></font>
    <font><b/><sz val="10"/><name val="Arial"/><color rgb="FF000000"/></font>
    <font><b/><sz val="10"/><name val="Arial"/><color rgb="FF8B0000"/></font>
    <font><b/><sz val="12"/><name val="Arial"/><color rgb="FFFFFFFF"/></font>
  </fonts>
  <fills count="10">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1A1A1A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFD9E1F2"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2EFDA"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFCE4D6"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFD7D7"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF5F0EB"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFC0392B"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"><color rgb="FFD0D0D0"/></left><right style="thin"><color rgb="FFD0D0D0"/></right><top style="thin"><color rgb="FFD0D0D0"/></top><bottom style="thin"><color rgb="FFD0D0D0"/></bottom><diagonal/></border>
    <border><left/><right/><top style="medium"><color rgb="FF1A1A1A"/></top><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="11">
    <xf numFmtId="0"   fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
    <xf numFmtId="0"   fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment horizontal="center"/></xf>
    <xf numFmtId="0"   fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="2" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="3" fillId="7" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="2" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="166" fontId="2" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="2" fillId="8" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0"   fontId="4" fillId="9" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment horizontal="left"/></xf>
  </cellXfs>
</styleSheet>';

// ─── HELPER: celda XML ───────────────────────────────────────────────────────
function cell($ref, $value, $style=0, $type='auto'){
    if($type==='auto'){
        if(is_numeric($value) && $value!=='') $type='n';
        else $type='s';
    }
    $s = $style > 0 ? " s=\"$style\"" : '';
    if($type==='n'){
        return "<c r=\"$ref\"$s><v>".xe($value)."</v></c>";
    } else {
        return "<c r=\"$ref\"$s t=\"inlineStr\"><is><t>".xe($value)."</t></is></c>";
    }
}

function colLetter($n){ // 0-based
    $letters='';
    $n++;
    while($n>0){$n--;$letters=chr(65+($n%26)).$letters;$n=intdiv($n,26);}
    return $letters;
}

// ─── HOJA RESUMEN ────────────────────────────────────────────────────────────
function buildResumenSheet($carta, $fichas){
    $rows=[];
    // Fila 1: título
    $rows[]=[[xe('ESCANDALLOS — '.strtoupper($carta['name'])), 10, 's']];
    $rows[]=[];
    // Fila 3: info carta
    $rows[]=[
        ['CARTA', 2,'s'],['TEMPORADA',2,'s'],['AÑO',2,'s'],['RESTAURANTE',2,'s'],['FICHAS',2,'s']
    ];
    $rows[]=[
        [xe($carta['name']),0,'s'],[xe($carta['season']??''),0,'s'],[$carta['year']??'',0,'s'],[xe($carta['restaurant_name']??''),0,'s'],[count($fichas),0,'n']
    ];
    $rows[]=[];
    // Cabecera tabla
    $rows[]=[
        ['PLATO',1,'s'],['PARTIDA',1,'s'],['PERS.',1,'s'],
        ['COSTE/PERS.',1,'s'],['PVP S/IVA',1,'s'],['PVP+IVA',1,'s'],
        ['FOOD COST %',1,'s'],['IVA %',1,'s']
    ];
    foreach($fichas as $f){
        $coste=n2($f['cost_per_portion']);
        $pvp=n2($f['pvp']);
        $pvpIva=n2($f['pvp_with_vat']);
        $fc=n2($f['ratio_cost_income']);
        $iva=n2($f['vat_rate']??10);
        $rows[]=[
            [xe($f['ficha_name']),0,'s'],
            [xe($f['partida_name']??''),0,'s'],
            [$f['portions'],0,'n'],
            [$coste,4,'n'],   // coste verde
            [$pvp,5,'n'],     // pvp rojo
            [$pvpIva,6,'n'],  // pvp+iva naranja
            [$fc,7,'n'],      // food cost amarillo
            [$iva,8,'n'],
        ];
    }
    return $rows;
}

// ─── HOJA POR FICHA ──────────────────────────────────────────────────────────
function buildFichaSheet($f, $ings){
    $rows=[];
    // Título
    $rows[]=[[xe(strtoupper($f['ficha_name'])),10,'s']];
    $rows[]=[];
    // Info ficha
    $rows[]=[
        ['Partida',2,'s'],[xe($f['partida_name']??''),0,'s'],
        ['Personas',2,'s'],[$f['portions'],0,'n'],
        ['IVA',2,'s'],[n2($f['vat_rate']??10).'\%',0,'s']
    ];
    $rows[]=[
        ['Coste/persona',2,'s'],[n2($f['cost_per_portion']),4,'n'],
        ['PVP s/IVA',2,'s'],[n2($f['pvp']),5,'n'],
        ['PVP+IVA',2,'s'],[n2($f['pvp_with_vat']),6,'n'],
        ['Food Cost',2,'s'],[n2($f['ratio_cost_income']),7,'n']
    ];
    $rows[]=[];
    // Cabecera escandallo
    $rows[]=[
        ['INGREDIENTE',1,'s'],['CANTIDAD',1,'s'],['UNIDAD',1,'s'],
        ['MERMA %',1,'s'],['CANT. BRUTA',1,'s'],
        ['COSTE/UD.',1,'s'],['COSTE LÍNEA',1,'s']
    ];
    $totalCost=0;
    foreach($ings as $ing){
        $qty=(float)($ing['quantity']??0);
        $waste=(float)($ing['waste_percent']??0);
        $uc=(float)($ing['unit_cost']??0);
        $gross=$waste>0?$qty/(1-$waste/100):$qty;
        $cost=round($gross*$uc,2);
        $totalCost+=$cost;
        $rows[]=[
            [xe($ing['ingredient_name']??''),0,'s'],
            [round($qty,3),8,'n'],
            [xe($ing['ingredient_unit']??''),0,'s'],
            [round($waste,2),8,'n'],
            [round($gross,3),8,'n'],
            [round($uc,2),3,'n'],   // coste/ud moneda normal
            [$cost,3,'n'],          // coste línea moneda normal
        ];
    }
    // Fila total
    $rows[]=[
        ['',0,'s'],['',0,'s'],['',0,'s'],['',0,'s'],['',0,'s'],
        ['TOTAL ESCANDALLO',9,'s'],
        [round($totalCost,2),9,'n']
    ];
    return $rows;
}

// ─── CONSTRUIR HOJAS ─────────────────────────────────────────────────────────
$allSheets=[];
$allNames=[];

$allSheets[]=buildResumenSheet($carta,$fichas);
$allNames[]='Resumen';

foreach($fichas as $f){
    $fichaId=$f['ficha_id'];
    $ings=Database::all("SELECT fi.*,COALESCE(p.name,br.name) as ingredient_name,COALESCE(p.unit,br.net_unit) as ingredient_unit,COALESCE(p.real_unit_cost,br.net_cost_per_unit) as unit_cost FROM ficha_ingredients fi LEFT JOIN products p ON fi.product_id=p.id LEFT JOIN base_recipes br ON fi.sub_recipe_id=br.id WHERE fi.ficha_id=? ORDER BY fi.sort_order",[$fichaId]);
    $allSheets[]=buildFichaSheet($f,$ings);
    $sheetName=preg_replace('/[\/\\\?\*\[\]:]/','',$f['ficha_name']);
    $sheetName=mb_substr($sheetName,0,28,'UTF-8');
    $allNames[]=$sheetName;
}

// ─── GENERAR XLSX ────────────────────────────────────────────────────────────
$tmpDir=sys_get_temp_dir().'/xlsx_'.uniqid();
mkdir($tmpDir);mkdir($tmpDir.'/_rels');mkdir($tmpDir.'/xl');
mkdir($tmpDir.'/xl/worksheets');mkdir($tmpDir.'/xl/_rels');

// [Content_Types].xml
$ct='<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>';
foreach(array_keys($allSheets) as $i) $ct.='<Override PartName="/xl/worksheets/sheet'.($i+1).'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
$ct.='<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>';
file_put_contents($tmpDir.'/[Content_Types].xml',$ct);

file_put_contents($tmpDir.'/_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');

$wbRels='<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
foreach(array_keys($allSheets) as $i) $wbRels.='<Relationship Id="rId'.($i+1).'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'.($i+1).'.xml"/>';
$wbRels.='<Relationship Id="rId'.(count($allSheets)+1).'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
file_put_contents($tmpDir.'/xl/_rels/workbook.xml.rels',$wbRels);

$wb='<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>';
foreach($allNames as $i=>$name) $wb.='<sheet name="'.xe($name).'" sheetId="'.($i+1).'" r:id="rId'.($i+1).'"/>';
$wb.='</sheets></workbook>';
file_put_contents($tmpDir.'/xl/workbook.xml',$wb);

file_put_contents($tmpDir.'/xl/styles.xml',$stylesXml);

// Generar cada hoja
foreach($allSheets as $si=>$rows){
    $ws='<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    // Anchos de columna
    $ws.='<cols><col min="1" max="1" width="35" customWidth="1"/><col min="2" max="2" width="12" customWidth="1"/><col min="3" max="3" width="10" customWidth="1"/><col min="4" max="4" width="10" customWidth="1"/><col min="5" max="5" width="12" customWidth="1"/><col min="6" max="6" width="14" customWidth="1"/><col min="7" max="7" width="14" customWidth="1"/><col min="8" max="8" width="10" customWidth="1"/></cols>';
    $ws.='<sheetData>';
    foreach($rows as $ri=>$row){
        if(empty($row)){$ws.='<row r="'.($ri+1).'"></row>';continue;}
        $ws.='<row r="'.($ri+1).'">';
        foreach($row as $ci=>$cellData){
            $ref=colLetter($ci).($ri+1);
            if(is_array($cellData)){
                [$val,$style,$type]=$cellData;
                $ws.=cell($ref,$val,$style,$type);
            } else {
                $ws.=cell($ref,$cellData,0,'auto');
            }
        }
        $ws.='</row>';
    }
    $ws.='</sheetData></worksheet>';
    file_put_contents($tmpDir.'/xl/worksheets/sheet'.($si+1).'.xml',$ws);
}

// Crear XLSX (ZIP)
$xlsxFile=sys_get_temp_dir().'/escandallo_'.time().'.xlsx';
$zip=new ZipArchive();
$zip->open($xlsxFile,ZipArchive::CREATE|ZipArchive::OVERWRITE);
$files=new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tmpDir),RecursiveIteratorIterator::LEAVES_ONLY);
foreach($files as $file){
    if(!$file->isDir()){
        $filePath=$file->getRealPath();
        $relativePath=substr($filePath,strlen($tmpDir)+1);
        $zip->addFile($filePath,$relativePath);
    }
}
$zip->close();

// Limpiar tmp
array_map('unlink',glob($tmpDir.'/xl/worksheets/*.xml'));
array_map('unlink',glob($tmpDir.'/xl/_rels/*.rels'));
array_map('unlink',glob($tmpDir.'/_rels/*.rels'));
array_map('unlink',glob($tmpDir.'/xl/*.xml'));
array_map('unlink',glob($tmpDir.'/*.xml'));
@rmdir($tmpDir.'/xl/worksheets');@rmdir($tmpDir.'/xl/_rels');@rmdir($tmpDir.'/xl');@rmdir($tmpDir.'/_rels');@rmdir($tmpDir);

$cartaName=preg_replace('/[^a-zA-Z0-9_-]/','_',$carta['name']);
header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
header('Content-Disposition: attachment; filename="Escandallos_'.$cartaName.'.xlsx"');
header('Content-Length: '.filesize($xlsxFile));
readfile($xlsxFile);
unlink($xlsxFile);
