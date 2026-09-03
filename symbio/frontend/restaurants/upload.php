<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::requireAdmin();Auth::requireActiveLicense($user);Auth::blockIfReadOnly();
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de restaurante requerido',400);$clientId=(int)$user['clientId'];
$type=getParam('type','logo'); // logo | image | floor_sala | floor_cocina | floor_otros
$allowedTypes=['logo','image','floor_sala','floor_cocina','floor_otros'];
if(!in_array($type,$allowedTypes))Response::error('Tipo de archivo no válido',400);
$restaurant=Database::get('SELECT * FROM restaurants WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
if(!$restaurant)Response::notFound('Restaurante no encontrado');
$fileKey=array_key_first($_FILES);if(!$fileKey)Response::error('No se recibio ningun archivo',400);
$file=$_FILES[$fileKey];if($file['error']!==UPLOAD_ERR_OK)Response::error('Error al subir el archivo',400);
if($file['size']>MAX_FILE_SIZE)Response::error('El archivo es demasiado grande (max. 5MB)',400);
$finfo=finfo_open(FILEINFO_MIME_TYPE);$mimeType=finfo_file($finfo,$file['tmp_name']);finfo_close($finfo);
$allowedMimes=array_merge(ALLOWED_IMAGE_TYPES,['application/pdf']);
if(!in_array($mimeType,$allowedMimes))Response::error('Tipo de archivo no permitido.',400);
$uploadDir=UPLOAD_DIR.'restaurants/';if(!is_dir($uploadDir))mkdir($uploadDir,0755,true);
$ext=match($mimeType){'image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp','image/gif'=>'gif','application/pdf'=>'pdf',default=>'jpg'};
$filename='restaurant_'.$id.'_'.$type.'_'.time().'.'.$ext;$filepath=$uploadDir.$filename;
if(!move_uploaded_file($file['tmp_name'],$filepath))Response::error('Error al guardar el archivo',500);
$fileUrl=UPLOAD_URL.'restaurants/'.$filename;
$colMap=['logo'=>'logo_url','image'=>'image_url','floor_sala'=>'floor_plan_sala','floor_cocina'=>'floor_plan_cocina','floor_otros'=>'floor_plan_otros'];
$col=$colMap[$type];
// Borrar archivo anterior
if($restaurant[$col]){$oldFile=str_replace(UPLOAD_URL,UPLOAD_DIR,$restaurant[$col]);if(file_exists($oldFile))unlink($oldFile);}
Database::run("UPDATE restaurants SET $col=?,updated_at=NOW() WHERE id=?",[$fileUrl,$id]);
Response::success(['url'=>$fileUrl,'type'=>$type],'Archivo subido correctamente');
