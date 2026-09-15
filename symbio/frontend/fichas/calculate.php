<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de ficha requerido',400);
$clientId=(int)($user['clientId']??0);$isSA=$user['role']==='superadmin';
$ficha=$isSA?Database::get('SELECT * FROM fichas_tecnicas WHERE id=? AND is_active=1',[$id]):Database::get('SELECT * FROM fichas_tecnicas WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
if(!$ficha)Response::notFound('Ficha no encontrada');
$ings=Database::all("SELECT fi.*,COALESCE(p.name,br.name) as ingredient_name,COALESCE(p.real_unit_cost,br.net_cost_per_unit) as uc FROM ficha_ingredients fi LEFT JOIN products p ON fi.product_id=p.id LEFT JOIN base_recipes br ON fi.sub_recipe_id=br.id WHERE fi.ficha_id=? ORDER BY fi.sort_order",[$id]);
$totalCost=0;
for($i=0;$i<count($ings);$i++){
    $qty=(float)($ings[$i]['quantity']??0);$waste=(float)($ings[$i]['waste_percent']??0);$uc=(float)($ings[$i]['uc']??$ings[$i]['unit_cost']??0);
    $gross=$waste>0?$qty/(1-$waste/100):$qty;$lineCost=round($gross*$uc,4);
    $ings[$i]['gross_quantity']=$gross;$ings[$i]['line_cost']=$lineCost;$ings[$i]['unit_cost_real']=$uc;
    $totalCost+=$lineCost;
}
$nonFood=(float)($ficha['non_food_cost']??0);$totalCost+=$nonFood;
$portions=max(1,(int)($ficha['portions']??1));
$costPerPortion=round($totalCost/$portions,4);
$ratio=(float)($ficha['ratio_cost_income']??0);
$pvp=$ratio>0?round($costPerPortion/($ratio/100),2):0;
$vatRate=(float)($ficha['vat_rate']??10);
$pvpVat=round($pvp*(1+$vatRate/100),2);
$grossMargin=round($pvp-$costPerPortion,2);
Database::run("UPDATE fichas_tecnicas SET total_cost=?,cost_per_portion=?,pvp=?,pvp_with_vat=?,gross_margin=?,updated_at=NOW() WHERE id=?",[$totalCost,$costPerPortion,$pvp,$pvpVat,$grossMargin,$id]);
Response::success(['totalCost'=>round($totalCost,2),'costPerPortion'=>round($costPerPortion,2),'pvp'=>$pvp,'pvpWithVat'=>$pvpVat,'grossMargin'=>$grossMargin,'nonFoodCost'=>$nonFood,'ingredients'=>$ings]);
