<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Solo POST',405);
$user=Auth::authenticate();
if(!in_array($user['role'],['admin','superadmin']))Response::forbidden('Solo admin');

$isSA=$user['role']==='superadmin';
$clientId=(int)($user['clientId']??0);

// Obtener fichas a recalcular
if($isSA){
    $fichas=Database::all('SELECT id,client_id,portions,ratio_cost_income,vat_rate FROM fichas_tecnicas WHERE is_active=1 ORDER BY client_id,id',[]);
}else{
    $fichas=Database::all('SELECT id,client_id,portions,ratio_cost_income,vat_rate FROM fichas_tecnicas WHERE client_id=? AND is_active=1 ORDER BY id',[$clientId]);
}

$updated=0;$errors=0;

foreach($fichas as $ft){
    $id=(int)$ft['id'];
    try{
        // Calcular coste total de ingredientes directos
        $ingredients=Database::all("SELECT fi.*,
            COALESCE(p.real_unit_cost,0) as prod_cost,
            COALESCE(br.net_cost_per_unit,0) as sub_cost,
            CASE WHEN p.family_id IN (38,39,40,41) THEN 1 ELSE 0 END as is_nonfood
            FROM ficha_ingredients fi
            LEFT JOIN products p ON fi.product_id=p.id
            LEFT JOIN base_recipes br ON fi.sub_recipe_id=br.id
            WHERE fi.ficha_id=? ORDER BY fi.sort_order",[$id]);

        $totalCost=0;$nfCost=0;
        foreach($ingredients as $ing){
            $qty=(float)($ing['quantity']??0);
            $waste=(float)($ing['waste_percent']??0);
            $unitCost=$ing['product_id']?(float)$ing['prod_cost']:(float)$ing['sub_cost'];
            $grossQty=$waste>0?$qty/(1-$waste/100):$qty;
            $lineCost=round($grossQty*$unitCost,4);
            if($ing['is_nonfood']){$nfCost+=$lineCost;}else{$totalCost+=$lineCost;}
        }
        $totalConNF=$totalCost+$nfCost;

        // Calcular PVP sugerido
        $portions=max(1,(int)($ft['portions']??1));
        $costPerPortion=$portions>0?round($totalConNF/$portions,4):0;
        $ratio=(float)($ft['ratio_cost_income']??25);
        $pvp=$ratio>0?round($costPerPortion/($ratio/100),2):0;
        $vatRate=(float)($ft['vat_rate']??10);
        $pvpWithVat=round($pvp*(1+$vatRate/100),2);
        $grossMargin=$pvp>0?round((($pvp-$costPerPortion)/$pvp)*100,2):0;

        Database::run("UPDATE fichas_tecnicas SET total_cost=?,cost_per_portion=?,pvp=?,pvp_with_vat=?,gross_margin=?,updated_at=NOW() WHERE id=?",
            [$totalConNF,$costPerPortion,$pvp,$pvpWithVat,$grossMargin,$id]);
        $updated++;
    }catch(Exception $e){$errors++;}
}

Response::success(['updated'=>$updated,'errors'=>$errors,'total'=>count($fichas)],"$updated fichas recalculadas");
