<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();Auth::requireActiveLicense($user);
$families=Database::all('SELECT id,legacy_id,name FROM product_families WHERE is_active=1 ORDER BY name ASC',[]);
$conservations=Database::all('SELECT code,name,description,temp_min,temp_max,icon FROM conservation_types ORDER BY sort_order ASC',[]);
$allergens=Database::all('SELECT id,legacy_id,name,icon_file,is_official,notes FROM allergens ORDER BY sort_order ASC',[]);
Response::success(['families'=>$families,'conservations'=>$conservations,'allergens'=>$allergens]);
