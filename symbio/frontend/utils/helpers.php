<?php
function getBody(): array { $raw=file_get_contents('php://input');if(!$raw)return $_POST?:[];$data=json_decode($raw,true);return is_array($data)?$data:[]; }
function getParam(string $key, mixed $default=null): mixed { return $_GET[$key]??$default; }
function sanitize(?string $value): ?string { if($value===null)return null;$v=trim($value);return $v===''?null:$v; }
function desanitize(?string $value): ?string { if($value===null)return null;return html_entity_decode($value,ENT_QUOTES|ENT_HTML5,'UTF-8'); }
function desanitizeRow(array $row): array { foreach($row as $k=>$v){if(is_string($v))$row[$k]=desanitize($v);}return $row; }
function isValidEmail(string $email): bool { return filter_var($email,FILTER_VALIDATE_EMAIL)!==false; }
function isValidPassword(string $password): bool { return strlen($password)>=8&&preg_match('/[A-Z]/',$password)&&preg_match('/[a-z]/',$password)&&preg_match('/[0-9]/',$password); }
function generateToken(int $bytes=32): string { return bin2hex(random_bytes($bytes)); }
function generateUuid(): string { $d=random_bytes(16);$d[6]=chr(ord($d[6])&0x0f|0x40);$d[8]=chr(ord($d[8])&0x3f|0x80);return vsprintf('%s%s-%s-%s-%s-%s%s%s',str_split(bin2hex($d),4)); }
function futureDate(int $days=0, int $hours=0, int $minutes=0): string { return date('Y-m-d H:i:s',time()+$days*86400+$hours*3600+$minutes*60); }
function now(): string { return date('Y-m-d H:i:s'); }
function getClientIp(): string { foreach(['HTTP_CF_CONNECTING_IP','HTTP_X_FORWARDED_FOR','HTTP_X_REAL_IP','REMOTE_ADDR'] as $k){if(!empty($_SERVER[$k]))return trim(explode(',',$_SERVER[$k])[0]);}return '0.0.0.0'; }
function getDeviceInfo(): array { $ua=$_SERVER['HTTP_USER_AGENT']??'';$type=preg_match('/Mobile|Android|iPhone|iPad/i',$ua)?'mobile':'desktop';$name='Dispositivo';if(preg_match('/Windows/i',$ua))$name='Windows';elseif(preg_match('/Mac OS/i',$ua))$name='Mac';elseif(preg_match('/Android/i',$ua))$name='Android';elseif(preg_match('/iPhone/i',$ua))$name='iPhone';elseif(preg_match('/iPad/i',$ua))$name='iPad';return['deviceName'=>$name,'deviceType'=>$type]; }
function getUserWithLicense(int $userId): ?array {
    $user=Database::get("SELECT u.*,l.id as license_id,l.status as license_status,l.demo_ends_at,l.current_period_end,l.grace_ends_at,COALESCE(l.mod_appcc_registros,0) as mod_appcc_registros,COALESCE(l.mod_consultoria,0) as mod_consultoria,p.name as plan_name,p.code as plan_code,p.mod_products,p.mod_suppliers,p.mod_recipes,p.mod_menus_carta,p.mod_events,p.mod_operations,p.mod_inventory,p.mod_clients,p.mod_budgets FROM users u LEFT JOIN licenses l ON l.client_id=u.client_id AND l.status NOT IN ('cancelled','expired') LEFT JOIN plans p ON l.plan_id=p.id WHERE u.id=? ORDER BY l.created_at DESC LIMIT 1",[$userId]);
    if(!$user)return null;
    if($user['role']==='superadmin'){foreach(['products','suppliers','recipes','menus_carta','events','operations','inventory','clients','budgets'] as $m)$user['mod_'.$m]=1;$user['mod_appcc_registros']=1;$user['mod_consultoria']=1;}
    return $user;
}
function logActivity(int $userId, ?int $clientId, string $action, string $entityType='', ?int $entityId=null, ?string $details=null): void {
    try{Database::run("INSERT INTO activity_log (user_id,client_id,action,entity_type,entity_id,details,ip_address) VALUES (?,?,?,?,?,?,?)",[$userId,$clientId,$action,$entityType,$entityId,$details,getClientIp()]);}catch(Throwable $e){}
}
