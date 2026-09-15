<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::requireAdmin();Auth::requireActiveLicense($user);Auth::blockIfReadOnly();
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de cliente requerido',400);$clientId=(int)$user['clientId'];
$client=Database::get('SELECT * FROM business_clients WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
if(!$client)Response::notFound('Cliente no encontrado');
if(!isset($_FILES['logo']))Response::error('No se recibio ningun archivo',400);
$file=$_FILES['logo'];if($file['error']!==UPLOAD_ERR_OK)Response::error('Error al subir el archivo',400);
if($file['size']>MAX_FILE_SIZE)Response::error('El archivo es demasiado grande',400);
$finfo=finfo_open(FILEINFO_MIME_TYPE);$mimeType=finfo_file($finfo,$file['tmp_name']);finfo_close($finfo);
if(!in_array($mimeType,ALLOWED_IMAGE_TYPES))Response::error('Tipo de archivo no permitido.',400);
$uploadDir=UPLOAD_DIR.'business-clients/';if(!is_dir($uploadDir))mkdir($uploadDir,0755,true);
if($client['logo_url']){$oldFile=str_replace(UPLOAD_URL,UPLOAD_DIR,$client['logo_url']);if(file_exists($oldFile))unlink($oldFile);}
$ext=match($mimeType){'image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp',default=>'png'};
$filename='client_'.$id.'_'.time().'.'.$ext;$filepath=$uploadDir.$filename;
if(!move_uploaded_file($file['tmp_name'],$filepath))Response::error('Error al guardar el archivo',500);
$logoUrl=UPLOAD_URL.'business-clients/'.$filename;
Database::run('UPDATE business_clients SET logo_url=?,updated_at=NOW() WHERE id=?',[$logoUrl,$id]);
Response::success(['logoUrl'=>$logoUrl],'Logo actualizado correctamente');
