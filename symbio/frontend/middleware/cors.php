<?php
$origin=$_SERVER['HTTP_ORIGIN']??'';
$allowed=['https://symbio.cookinup.es','http://localhost:5173','http://localhost:3000'];
if(in_array($origin,$allowed))header("Access-Control-Allow-Origin: $origin");
else header("Access-Control-Allow-Origin: https://symbio.cookinup.es");
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS, PATCH');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept');
header('Access-Control-Max-Age: 86400');
header('Content-Type: application/json; charset=UTF-8');
if($_SERVER['REQUEST_METHOD']==='OPTIONS'){http_response_code(204);exit;}
