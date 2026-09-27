<?php
require_once __DIR__.'/../config/bootstrap.php';
$tokenFromGet=getParam('token','');
if($tokenFromGet){$payload=JWT::decode($tokenFromGet,JWT_SECRET);if(!$payload||isset($payload['_expired']))Response::unauthorized('Token invalido');$user=$payload;}
else{$user=Auth::authenticate();}
$clientId=(int)($user['clientId']??$user['client_id']??0);$isSA=$user['role']==='superadmin';
$cartaId=(int)($_GET['carta_id']??0);if(!$cartaId)Response::error('ID de carta requerido',400);

$carta=$isSA?Database::get("SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.phone as restaurant_phone FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id WHERE c.id=? AND c.is_active=1",[$cartaId]):Database::get("SELECT c.*,r.name as restaurant_name,r.logo_url as restaurant_logo,r.address as restaurant_address,r.city as restaurant_city,r.phone as restaurant_phone FROM cartas c LEFT JOIN restaurants r ON c.restaurant_id=r.id WHERE c.id=? AND c.client_id=? AND c.is_active=1",[$cartaId,$clientId]);
if(!$carta)Response::notFound('Carta no encontrada');

$fichas=Database::all("SELECT cf.ficha_id,ft.name as ficha_name,ft.is_vegan,ft.no_official_allergens,p.name as partida_name FROM carta_fichas cf JOIN fichas_tecnicas ft ON cf.ficha_id=ft.id LEFT JOIN partidas p ON ft.partida_id=p.id WHERE cf.carta_id=? AND cf.is_active=1 ORDER BY p.name,ft.name",[$cartaId]);

$logoSymbio='https://symbio.cookinup.es/logo-symbio.png';
$restaurantLogo=$carta['restaurant_logo']??'';
$baseAlergUrl='https://symbio.cookinup.es/assets/alergenos/';

// Recopilar alérgenos por ficha
$fichasAlergenos=[];
foreach($fichas as $f){
    $fichaId=$f['ficha_id'];
    $seen=[];
    // Ingredientes directos
    $pids=array_column(Database::all("SELECT DISTINCT fi.product_id FROM ficha_ingredients fi WHERE fi.ficha_id=? AND fi.product_id IS NOT NULL",[$fichaId]),'product_id');
    // Subrecetas
    $bases=Database::all("SELECT base_recipe_id FROM ficha_base_recipes WHERE ficha_id=?",[$fichaId]);
    foreach($bases as $br){
        if(!empty($br['base_recipe_id'])){
            $subPids=array_column(Database::all("SELECT DISTINCT bri.product_id FROM base_recipe_ingredients bri WHERE bri.base_recipe_id=? AND bri.product_id IS NOT NULL",[$br['base_recipe_id']]),'product_id');
            $pids=array_merge($pids,$subPids);
        }
    }
    foreach(array_unique($pids) as $pid){
        if(!$pid)continue;
        $pas=Database::all("SELECT pa.allergen_id,pa.contains,pa.traces,pa.may_contain,a.name as allergen_name,a.icon_file FROM product_allergens pa JOIN allergens a ON pa.allergen_id=a.id WHERE pa.product_id=?",[$pid]);
        foreach($pas as $pa){
            $aid=$pa['allergen_id'];
            if(!isset($seen[$aid])){$seen[$aid]=['name'=>$pa['allergen_name'],'icon'=>$pa['icon_file']??'','contains'=>0,'traces'=>0,'may_contain'=>0];}
            if($pa['contains'])$seen[$aid]['contains']=1;
            elseif($pa['traces']&&!$seen[$aid]['contains'])$seen[$aid]['traces']=1;
            elseif($pa['may_contain']&&!$seen[$aid]['contains']&&!$seen[$aid]['traces'])$seen[$aid]['may_contain']=1;
        }
    }
    $fichasAlergenos[$fichaId]=$seen;
}

// Obtener todos los alérgenos únicos para las columnas
$allAllergens=Database::all('SELECT id,name,icon_file FROM allergens ORDER BY sort_order',[]);

header('Content-Type: text/html; charset=UTF-8');

echo '<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Alérgenos &mdash; '.htmlspecialchars($carta['name']).'</title>
<style>
@import url(\'https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;500;600;700&display=swap\');

*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:\'Josefin Sans\',Arial,sans-serif;font-size:10px;color:#1a1a1a;background:#fff;padding:15px;}
@page{size:A4 landscape;margin:0.8cm;}
@media print{body{padding:0;}}
.header{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #c0392b;padding-bottom:10px;margin-bottom:15px;}
.header-left{display:flex;align-items:center;gap:15px;}
.header-info .restaurant{font-size:13px;font-weight:700;color:#c0392b;}
.header-info .carta{font-size:11px;font-weight:700;color:#1a1a1a;margin-top:2px;}
.header-info .sub{font-size:9px;color:#888;margin-top:2px;}
.logos{display:flex;align-items:center;gap:15px;}
.logos img{max-height:40px;object-fit:contain;}
table{width:100%;border-collapse:collapse;font-size:9px;}
th{background:#1a1a1a;color:#fff;padding:5px 4px;text-align:center;font-size:8px;text-transform:uppercase;white-space:nowrap;}
th.plato{text-align:left;width:180px;}
th.partida{text-align:left;width:100px;}
td{padding:4px;border-bottom:1px solid #eee;vertical-align:middle;}
td.plato-name{font-weight:600;font-size:9px;}
td.partida-name{font-size:8px;color:#888;}
td.alerg-cell{text-align:center;}
tr:nth-child(even) td{background:#fafafa;}
.partida-header td{background:#f5f0eb;font-weight:700;color:#c0392b;font-size:9px;padding:5px 4px;}
.icon-img{width:18px;height:18px;object-fit:contain;vertical-align:middle;}
.contains{color:#c0392b;font-weight:700;font-size:11px;}
.traces{color:#e67e22;font-weight:700;font-size:10px;}
.may-contain{color:#f39c12;font-weight:700;font-size:10px;}
.vegan{color:#27ae60;font-size:8px;font-weight:700;}
.legend{margin-top:12px;display:flex;gap:20px;font-size:8px;color:#555;}
.legend-item{display:flex;align-items:center;gap:4px;}
.footer{margin-top:10px;font-size:8px;color:#aaa;display:flex;justify-content:space-between;}
</style></head><body>

<div class="header">
  <div class="header-left">
    '.($restaurantLogo?'<img src="'.htmlspecialchars($restaurantLogo).'" style="max-height:50px;object-fit:contain;" onerror="this.style.display=\'none\'">':'').'
    <div class="header-info">
      '.($carta['restaurant_name']?'<div class="restaurant">'.htmlspecialchars($carta['restaurant_name']).'</div>':'').'
      <div class="carta">LISTADO DE ALÉRGENOS &mdash; '.htmlspecialchars($carta['name']).'</div>
      <div class="sub">'.htmlspecialchars($carta['season']??'').' '.($carta['year']??'').' &nbsp;|&nbsp; '.date('d/m/Y').'</div>
    </div>
  </div>
  <div class="logos">
    <img src="'.$logoSymbio.'" onerror="this.style.display=\'none\'">
  </div>
</div>

<table>
  <thead>
    <tr>
      <th class="plato">Plato</th>
      <th class="partida">Partida</th>';

foreach($allAllergens as $alg){
    $icon=$alg['icon_file']?'<img src="'.$baseAlergUrl.htmlspecialchars($alg['icon_file']).'" class="icon-img" alt="'.htmlspecialchars($alg['name']).'" onerror="this.style.display=\'none\'">':'';
    echo '<th title="'.htmlspecialchars($alg['name']).'">'.$icon.'</th>';
}
echo '</tr></thead><tbody>';

$lastPartida='';
foreach($fichas as $f){
    $fichaId=$f['ficha_id'];
    $partida=$f['partida_name']??'Sin partida';
    
    if($partida!==$lastPartida){
        $cols=2+count($allAllergens);
        echo '<tr class="partida-header"><td colspan="'.$cols.'">'.htmlspecialchars($partida).'</td></tr>';
        $lastPartida=$partida;
    }
    
    $fichaAlerg=$fichasAlergenos[$fichaId]??[];
    $vegan=$f['is_vegan']?'<span class="vegan"> &#127807;</span>':'';
    
    echo '<tr>
    <td class="plato-name">'.htmlspecialchars($f['ficha_name']).$vegan.'</td>
    <td class="partida-name">'.htmlspecialchars($f['partida_name']??'').'</td>';
    
    foreach($allAllergens as $alg){
        $aid=$alg['id'];
        if(isset($fichaAlerg[$aid])){
            $a=$fichaAlerg[$aid];
            if($a['contains'])echo '<td class="alerg-cell"><span class="contains">&#9679;</span></td>';
            elseif($a['traces'])echo '<td class="alerg-cell"><span class="traces">&#9651;</span></td>';
            elseif($a['may_contain'])echo '<td class="alerg-cell"><span class="may-contain">&#9651;</span></td>';
            else echo '<td class="alerg-cell"></td>';
        }else{
            echo '<td class="alerg-cell"></td>';
        }
    }
    echo '</tr>';
}

echo '</tbody></table>

<div class="legend">
  <div class="legend-item"><span class="contains">&#9679;</span> Contiene</div>
  <div class="legend-item"><span class="traces">&#9651;</span> Trazas</div>
  <div class="legend-item"><span class="may-contain">&#9651;</span> Puede contener</div>
  <div class="legend-item"><span class="vegan">&#127807;</span> Vegano</div>
</div>

<div class="footer">
  <span>SYMBIO by Cookin\'Up &nbsp;|&nbsp; '.htmlspecialchars($carta['name']).'</span>
  <span>'.count($fichas).' platos</span>
</div>
</body></html>';
