<?php
class Auth {
    public static function authenticate(): array {
        $token=self::getBearerToken();if(!$token)Response::unauthorized('Token de autenticacion requerido');
        $payload=JWT::decode($token,JWT_SECRET);if(!$payload)Response::unauthorized('Token invalido o expirado');
        if(isset($payload['_expired']))Response::json(['error'=>'Token expirado','code'=>'TOKEN_EXPIRED'],401);
        return $payload;
    }
    public static function requireAdmin(): array {
        $user=self::authenticate();
        if($user['role']!=='admin')Response::forbidden('Se requiere rol de administrador de cliente');
        return $user;
    }
    public static function requireSuperAdmin(): array {
        $user=self::authenticate();if($user['role']!=='superadmin')Response::forbidden('Acceso restringido a SuperAdmin');return $user;
    }
    public static function requireAdminOrSuperAdmin(): array {
        $user=self::authenticate();if(!in_array($user['role'],['admin','superadmin']))Response::forbidden('Se requiere rol de administrador');return $user;
    }
    public static function requireActiveLicense(array $user): void {
        if($user['role']==='superadmin')Response::forbidden('SuperAdmin no tiene acceso a modulos de datos');
        $status=$user['licenseStatus']??$user['license_status']??null;
        if(in_array($status,['active','demo','grace_period']))return;
        Response::json(['error'=>'Tu licencia no esta activa.','code'=>'LICENSE_INACTIVE','status'=>$status],403);
    }
    public static function blockIfReadOnly(array $user=null): void {
        if($user===null)$user=self::authenticate();if($user['role']==='superadmin')return;
        $status=$user['licenseStatus']??$user['license_status']??null;
        if($status==='grace_period')Response::json(['error'=>'Tu licencia esta en periodo de gracia. Solo lectura.','code'=>'READ_ONLY_MODE'],403);
    }
    public static function requireModule(array $user, string $module): void {
        if($user['role']==='superadmin')Response::forbidden('SuperAdmin no tiene acceso a modulos de datos');
        $key='mod_'.$module;if(empty($user[$key]))Response::forbidden("No tienes acceso al modulo: $module");
    }
    private static function getBearerToken(): ?string {
        $h=$_SERVER['HTTP_AUTHORIZATION']??$_SERVER['REDIRECT_HTTP_AUTHORIZATION']??'';
        if(preg_match('/Bearer\s+(.+)/i',$h,$m))return $m[1];return null;
    }
}
