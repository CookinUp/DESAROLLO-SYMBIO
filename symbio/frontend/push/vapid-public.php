<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='GET')Response::error('Metodo no permitido',405);
Response::success(['publicKey'=>VAPID_PUBLIC_KEY]);
