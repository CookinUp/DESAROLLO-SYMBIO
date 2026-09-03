<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::requireAdmin();Auth::requireActiveLicense($user);Auth::blockIfReadOnly();
$id=(int)($_GET['id']??0);if(!$id)Response::error('ID de ficha requerido',400);
$clientId=(int)$user['clientId'];
$ficha=Database::get('SELECT * FROM fichas_tecnicas WHERE id=? AND client_id=? AND is_active=1',[$id,$clientId]);
if(!$ficha)Response::notFound('Ficha no encontrada');
if(empty($_FILES['photo']))Response::error('No se recibió ninguna foto',400);
$file=$_FILES['photo'];
if($file['error']!==UPLOAD_ERR_OK)Response::error('Error al subir la foto',400);
if($file['size']>MAX_FILE_SIZE)Response::error('La foto es demasiado grande (máx 5MB)',400);
$finfo=finfo_open(FILEINFO_MIME_TYPE);$mime=finfo_file($finfo,$file['tmp_name']);finfo_close($finfo);
if(!in_array($mime,ALLOWED_IMAGE_TYPES))Response::error('Tipo de archivo no permitido',400);

$uploadDir=UPLOAD_DIR.'fichas/';
if(!is_dir($uploadDir))mkdir($uploadDir,0755,true);
$filename='ficha_'.$id.'_'.time().'.jpg'; // Always save as JPG
$dest=$uploadDir.$filename;

// Compress and resize image using GD
$maxW=1200;$maxH=900;$quality=82;
$src=null;
if($mime==='image/jpeg')$src=imagecreatefromjpeg($file['tmp_name']);
elseif($mime==='image/png')$src=imagecreatefrompng($file['tmp_name']);
elseif($mime==='image/webp')$src=imagecreatefromwebp($file['tmp_name']);
else $src=imagecreatefromjpeg($file['tmp_name']);

if($src){
    $origW=imagesx($src);$origH=imagesy($src);
    // Calculate new dimensions maintaining aspect ratio
    $ratio=min($maxW/$origW,$maxH/$origH,1); // Never upscale
    $newW=(int)round($origW*$ratio);$newH=(int)round($origH*$ratio);
    $dst=imagecreatetruecolor($newW,$newH);
    // White background for PNG transparency
    imagefill($dst,0,0,imagecolorallocate($dst,255,255,255));
    imagecopyresampled($dst,$src,0,0,0,0,$newW,$newH,$origW,$origH);
    imagejpeg($dst,$dest,$quality);
    imagedestroy($src);imagedestroy($dst);
} else {
    if(!move_uploaded_file($file['tmp_name'],$dest))Response::error('Error al guardar la foto',500);
}

// Delete old photo
if($ficha['photo_url']){
    $oldFile=basename($ficha['photo_url']);
    $oldPath=$uploadDir.$oldFile;
    if(file_exists($oldPath)&&$oldFile!=$filename)unlink($oldPath);
}

$url=UPLOAD_URL.'fichas/'.$filename;
Database::run('UPDATE fichas_tecnicas SET photo_url=?,updated_at=NOW() WHERE id=?',[$url,$id]);
Response::success(['photoUrl'=>$url],'Foto subida y comprimida correctamente');
