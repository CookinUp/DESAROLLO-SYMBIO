<?php
require_once __DIR__.'/../config/bootstrap.php';
if($_SERVER['REQUEST_METHOD']!=='POST')Response::error('Metodo no permitido',405);
$user=Auth::requireAdmin();Auth::requireActiveLicense($user);Auth::blockIfReadOnly();
$clientId=(int)$user['clientId'];

if(empty($_FILES['document']))Response::error('No se recibio ningun documento',400);
$file=$_FILES['document'];
if($file['error']!==UPLOAD_ERR_OK)Response::error('Error al subir el archivo',400);
if($file['size']>10*1024*1024)Response::error('El archivo es demasiado grande (max. 10MB)',400);

$allowedTypes=['image/jpeg','image/png','image/webp','application/pdf'];
$finfo=finfo_open(FILEINFO_MIME_TYPE);$mimeType=finfo_file($finfo,$file['tmp_name']);finfo_close($finfo);
if(!in_array($mimeType,$allowedTypes))Response::error('Tipo de archivo no permitido. Use JPG, PNG, WebP o PDF',400);

// Llamar a Mindee API - Invoice endpoint
$ch=curl_init();
$postData=['document'=>new CURLFile($file['tmp_name'],$mimeType,$file['name'])];
curl_setopt_array($ch,[
    CURLOPT_URL=>'https://api.mindee.net/v1/products/mindee/invoices/v4/predict',
    CURLOPT_RETURNTRANSFER=>true,
    CURLOPT_POST=>true,
    CURLOPT_POSTFIELDS=>$postData,
    CURLOPT_HTTPHEADER=>['Authorization: Token '.MINDEE_API_KEY],
    CURLOPT_TIMEOUT=>30,
]);
$response=curl_exec($ch);
$httpCode=curl_getinfo($ch,CURLINFO_HTTP_CODE);
$curlError=curl_error($ch);
curl_close($ch);

if($curlError)Response::error('Error de conexion con Mindee: '.$curlError,500);
if($httpCode!==201&&$httpCode!==200)Response::error('Error de Mindee (HTTP '.$httpCode.'): '.$response,500);

$data=json_decode($response,true);
if(!$data||!isset($data['document']))Response::error('Respuesta invalida de Mindee',500);

// Extraer datos del documento
$prediction=$data['document']['inference']['prediction']??[];
$pages=$data['document']['inference']['pages']??[];

// Datos del proveedor
$supplierName=$prediction['supplier_name']['value']??'';
$supplierAddress=$prediction['supplier_address']['value']??'';
$invoiceDate=$prediction['date']['value']??'';
$invoiceNumber=$prediction['invoice_number']['value']??'';
$totalAmount=$prediction['total_amount']['value']??null;

// Líneas de productos
$lineItems=[];
$rawItems=$prediction['line_items']??[];
foreach($rawItems as $item){
    $desc=$item['description']??'';
    $qty=(float)($item['quantity']??0);
    $unitPrice=(float)($item['unit_price']??0);
    $totalPrice=(float)($item['total_amount']??0);
    $unit=$item['unit_of_measure']??'';
    if(!$desc&&!$qty&&!$unitPrice)continue;
    // Calcular precio unitario si falta
    if($unitPrice<=0&&$totalPrice>0&&$qty>0)$unitPrice=round($totalPrice/$qty,4);
    $lineItems[]=[
        'description'=>trim($desc),
        'quantity'=>$qty,
        'unit'=>$unit,
        'unitPrice'=>$unitPrice,
        'totalPrice'=>$totalPrice,
        'matched'=>false,
        'productId'=>null,
        'productName'=>null,
        'action'=>'skip', // skip | create | update
    ];
}

// Intentar emparejar con productos existentes
$existingProducts=Database::all('SELECT id,name,unit,purchase_cost,format_quantity FROM products WHERE (client_id=? OR client_id IS NULL) AND is_active=1',[$clientId]);
foreach($lineItems as &$item){
    if(!$item['description'])continue;
    $descLower=strtolower($item['description']);
    $bestMatch=null;$bestScore=0;
    foreach($existingProducts as $prod){
        $prodLower=strtolower($prod['name']);
        // Similitud simple: palabras en común
        $descWords=explode(' ',$descLower);
        $prodWords=explode(' ',$prodLower);
        $common=count(array_intersect($descWords,$prodWords));
        $score=$common/max(count($descWords),count($prodWords));
        if($score>$bestScore&&$score>=0.5){$bestScore=$score;$bestMatch=$prod;}
    }
    if($bestMatch){
        $item['matched']=true;
        $item['productId']=$bestMatch['id'];
        $item['productName']=$bestMatch['name'];
        $item['action']='update';
        $item['matchScore']=round($bestScore*100);
    }else{
        $item['action']='create';
    }
}

Response::success([
    'supplier'=>['name'=>$supplierName,'address'=>$supplierAddress],
    'document'=>['date'=>$invoiceDate,'number'=>$invoiceNumber,'total'=>$totalAmount],
    'lineItems'=>$lineItems,
    'rawMindee'=>$prediction, // para debug
]);
