<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::authenticate();
if(!isset($_FILES['avatar']))Response::error('No se recibio ningun archivo',400);
$file=$_FILES['avatar'];if($file['error']!==UPLOAD_ERR_OK)Response::error('Error al subir el archivo',400);
if($file['size']>MAX_FILE_SIZE)Response::error('El archivo es demasiado grande (max. 5MB)',400);
$finfo=finfo_open(FILEINFO_MIME_TYPE);$mimeType=finfo_file($finfo,$file['tmp_name']);finfo_close($finfo);
if(!in_array($mimeType,ALLOWED_IMAGE_TYPES))Response::error('Tipo de archivo no permitido.',400);
$uploadDir=UPLOAD_DIR.'avatars/';if(!is_dir($uploadDir))mkdir($uploadDir,0755,true);
// Borrar avatar anterior
$oldUser=Database::get('SELECT avatar_url FROM users WHERE id=?',[$user['id']]);
if($oldUser['avatar_url']){$oldFile=str_replace(UPLOAD_URL,UPLOAD_DIR,$oldUser['avatar_url']);if(file_exists($oldFile))unlink($oldFile);}
$ext=match($mimeType){'image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp',default=>'jpg'};
$filename='avatar_'.$user['id'].'_'.time().'.'.$ext;$filepath=$uploadDir.$filename;
if(!move_uploaded_file($file['tmp_name'],$filepath))Response::error('Error al guardar el archivo',500);
$avatarUrl=UPLOAD_URL.'avatars/'.$filename;
Database::run('UPDATE users SET avatar_url=?,updated_at=NOW() WHERE id=?',[$avatarUrl,$user['id']]);
Response::success(['avatarUrl'=>$avatarUrl],'Avatar actualizado correctamente');
