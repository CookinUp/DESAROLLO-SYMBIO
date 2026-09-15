<?php
require_once __DIR__.'/../config/bootstrap.php';

/**
 * Envía una notificación Web Push sin librerías externas
 * Implementación manual de VAPID + Web Push Protocol
 */
function sendWebPush(string $endpoint, string $p256dh, string $auth, array $payload): bool {
    $payloadJson=json_encode($payload,JSON_UNESCAPED_UNICODE);
    
    // Generar clave efímera ECDH
    $localKey=openssl_pkey_new(['curve_name'=>'prime256v1','private_key_type'=>OPENSSL_KEYTYPE_EC]);
    $localKeyDetails=openssl_pkey_get_details($localKey);
    $localPublicKey=$localKeyDetails['ec']['x'].$localKeyDetails['ec']['y'];
    $localPublicKeyUncompressed="\x04".$localPublicKey;
    
    // Decodificar clave pública del cliente
    $clientPublicKey=base64_decode(strtr($p256dh,'-_','+/'));
    $authSecret=base64_decode(strtr($auth,'-_','+/'));
    
    // Calcular shared secret via ECDH
    $clientKeyResource=openssl_pkey_get_public(['curve_name'=>'prime256v1','x'=>substr($clientPublicKey,1,32),'y'=>substr($clientPublicKey,33,32)]);
    openssl_pkey_export($localKey,$localPrivPem);
    $sharedSecret='';
    openssl_dh_compute_key($sharedSecret,substr($clientPublicKey,1),$localKey);
    if(empty($sharedSecret))return false;
    
    // HKDF para derivar claves de cifrado
    $prk=hash_hmac('sha256',$sharedSecret,$authSecret,true);
    $info="WebPush: info\x00".$clientPublicKey.$localPublicKeyUncompressed;
    $ikm=hash_hmac('sha256',"\x01",$info,$prk,true);
    
    $salt=random_bytes(16);
    $prk2=hash_hmac('sha256',$ikm,$salt,true);
    $cekInfo="Content-Encoding: aes128gcm\x00";
    $cek=substr(hash_hmac('sha256',"\x01",$cekInfo,$prk2,true),0,16);
    $nonceInfo="Content-Encoding: nonce\x00";
    $nonce=substr(hash_hmac('sha256',"\x01",$nonceInfo,$prk2,true),0,12);
    
    // Cifrar payload con AES-128-GCM
    $paddedPayload=$payloadJson."\x02"; // padding delimiter
    $tag='';
    $encrypted=openssl_encrypt($paddedPayload,'aes-128-gcm',$cek,OPENSSL_RAW_DATA,$nonce,'',$tag,16);
    if($encrypted===false)return false;
    
    // Construir body: salt(16) + rs(4) + keyid_len(1) + keyid + ciphertext + tag
    $rs=pack('N',4096);
    $keyidLen=chr(strlen($localPublicKeyUncompressed));
    $body=$salt.$rs.$keyidLen.$localPublicKeyUncompressed.$encrypted.$tag;
    
    // Generar JWT VAPID
    $urlParts=parse_url($endpoint);
    $audience=$urlParts['scheme'].'://'.$urlParts['host'];
    $exp=time()+43200;
    $header=base64_encode(json_encode(['typ'=>'JWT','alg'=>'ES256']));
    $claims=base64_encode(json_encode(['aud'=>$audience,'exp'=>$exp,'sub'=>VAPID_SUBJECT]));
    $header=rtrim(strtr($header,'+/','-_'),'=');
    $claims=rtrim(strtr($claims,'+/','-_'),'=');
    $sigInput=$header.'.'.$claims;
    
    // Firmar con clave privada VAPID
    $privKeyDer=base64_decode(strtr(VAPID_PRIVATE_KEY,'-_','+/').'==');
    // Construir clave privada EC en formato PEM
    $privKeyHex=bin2hex($privKeyDer);
    $privKeyAsn1=hex2bin('3077020101042'.(strlen($privKeyHex)/2<32?'0':'').str_pad($privKeyHex,64,'0',STR_PAD_LEFT).'a00a06082a8648ce3d030107a14403420004'.bin2hex(substr(base64_decode(strtr(VAPID_PUBLIC_KEY,'-_','+/').'='),1)));
    $privKeyPem="-----BEGIN EC PRIVATE KEY-----\n".chunk_split(base64_encode($privKeyAsn1),64,"\n")."-----END EC PRIVATE KEY-----\n";
    
    $privKey=openssl_pkey_get_private($privKeyPem);
    if(!$privKey){
        // Fallback: usar openssl_sign directamente
        openssl_sign($sigInput,$sig,openssl_pkey_get_private("-----BEGIN EC PRIVATE KEY-----\n".chunk_split(base64_encode(hex2bin('307702010104'.sprintf('%02x',strlen($privKeyDer)).$privKeyHex.'a00a06082a8648ce3d030107')),64,"\n")."-----END EC PRIVATE KEY-----\n"),'SHA256');
    }else{
        openssl_sign($sigInput,$sig,$privKey,'SHA256');
    }
    $sigB64=rtrim(strtr(base64_encode($sig),'+/','-_'),'=');
    $jwt=$sigInput.'.'.$sigB64;
    
    // Enviar via cURL
    $ch=curl_init($endpoint);
    curl_setopt_array($ch,[
        CURLOPT_POST=>true,
        CURLOPT_POSTFIELDS=>$body,
        CURLOPT_RETURNTRANSFER=>true,
        CURLOPT_TIMEOUT=>10,
        CURLOPT_HTTPHEADER=>[
            'Content-Type: application/octet-stream',
            'Content-Encoding: aes128gcm',
            'TTL: 86400',
            'Authorization: vapid t='.$jwt.',k='.VAPID_PUBLIC_KEY,
        ]
    ]);
    $response=curl_exec($ch);
    $httpCode=curl_getinfo($ch,CURLINFO_HTTP_CODE);
    curl_close($ch);
    return $httpCode>=200&&$httpCode<300;
}

/**
 * Enviar notificación a todos los usuarios de un restaurante
 */
function notifyRestaurant(int $restaurantId, int $clientId, array $payload): int {
    $subs=Database::all('SELECT * FROM push_subscriptions WHERE restaurant_id=? AND client_id=?',[$restaurantId,$clientId]);
    // Si no hay subs por restaurante, buscar por cliente
    if(empty($subs)){
        $subs=Database::all('SELECT * FROM push_subscriptions WHERE client_id=?',[$clientId]);
    }
    $sent=0;
    foreach($subs as $sub){
        if(sendWebPush($sub['endpoint'],$sub['p256dh'],$sub['auth'],$payload))$sent++;
        else{
            // Eliminar suscripción inválida
            Database::run('DELETE FROM push_subscriptions WHERE id=?',[$sub['id']]);
        }
    }
    return $sent;
}
