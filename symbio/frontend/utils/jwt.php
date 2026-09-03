<?php
class JWT {
    public static function encode(array $payload, string $secret): string {
        $h=base64url_encode(json_encode(['alg'=>'HS256','typ'=>'JWT']));$p=base64url_encode(json_encode($payload));$s=base64url_encode(hash_hmac('sha256',"$h.$p",$secret,true));return "$h.$p.$s";
    }
    public static function decode(string $token, string $secret): ?array {
        $parts=explode('.',$token);if(count($parts)!==3)return null;[$h,$p,$s]=$parts;
        $expected=base64url_encode(hash_hmac('sha256',"$h.$p",$secret,true));if(!hash_equals($expected,$s))return null;
        $data=json_decode(base64url_decode($p),true);if(!$data)return null;
        if(isset($data['exp'])&&$data['exp']<time()){$data['_expired']=true;return $data;}return $data;
    }
    public static function generateAccessToken(array $user): string {
        return self::encode(['id'=>$user['id'],'uuid'=>$user['uuid']??'','role'=>$user['role'],'clientId'=>$user['client_id']??null,'restaurantId'=>$user['restaurant_id']??null,'email'=>$user['email'],'mod_products'=>(int)($user['mod_products']??0),'mod_suppliers'=>(int)($user['mod_suppliers']??0),'mod_recipes'=>(int)($user['mod_recipes']??0),'mod_menus_carta'=>(int)($user['mod_menus_carta']??0),'mod_events'=>(int)($user['mod_events']??0),'mod_operations'=>(int)($user['mod_operations']??0),'mod_inventory'=>(int)($user['mod_inventory']??0),'mod_clients'=>(int)($user['mod_clients']??0),'mod_budgets'=>(int)($user['mod_budgets']??0),'mod_appcc_registros'=>(int)($user['mod_appcc_registros']??0),'mod_consultoria'=>(int)($user['mod_consultoria']??0),'licenseStatus'=>$user['license_status']??null,'planName'=>$user['plan_name']??null,'planCode'=>$user['plan_code']??null,'iat'=>time(),'exp'=>time()+JWT_EXPIRY],JWT_SECRET);
    }
    public static function generateRefreshToken(array $user): string {
        return self::encode(['id'=>$user['id'],'uuid'=>$user['uuid']??'','iat'=>time(),'exp'=>time()+JWT_REFRESH_EXPIRY],JWT_REFRESH_SECRET);
    }
}
function base64url_encode(string $data): string{return rtrim(strtr(base64_encode($data),'+/','-_'),'=');}
function base64url_decode(string $data): string{return base64_decode(strtr($data,'-_','+/').str_repeat('=',(4-strlen($data)%4)%4));}
