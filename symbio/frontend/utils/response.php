<?php
class Response {
    public static function json(array $data, int $code=200): void { http_response_code($code);echo json_encode($data,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);exit; }
    public static function success(array $data=[], string $message='', int $code=200): void { $r=['success'=>true];if($message)$r['message']=$message;self::json(array_merge($r,$data),$code); }
    public static function error(string $message, int $code=400, string $errorCode=''): void { $r=['success'=>false,'error'=>$message];if($errorCode)$r['code']=$errorCode;self::json($r,$code); }
    public static function validationError(array $errors): void { self::json(['success'=>false,'error'=>'Datos invalidos','errors'=>$errors],422); }
    public static function unauthorized(string $message='No autorizado'): void { self::error($message,401,'UNAUTHORIZED'); }
    public static function forbidden(string $message='Acceso denegado'): void { self::error($message,403,'FORBIDDEN'); }
    public static function notFound(string $message='No encontrado'): void { self::error($message,404,'NOT_FOUND'); }
}
