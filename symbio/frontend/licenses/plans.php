<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
$plans=Database::all('SELECT * FROM plans WHERE is_active=1 ORDER BY price_monthly ASC',[]);Response::success(['plans'=>$plans]);
