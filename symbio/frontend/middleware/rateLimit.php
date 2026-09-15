<?php
/**
 * Rate Limiting - Protección contra ataques de fuerza bruta y DDoS
 */
class RateLimit {
    
    /**
     * Verificar rate limit por IP y endpoint
     * Usa la tabla rate_limits de la BD
     */
    public static function check(string $endpoint, int $maxRequests = 60, int $windowSeconds = 60): void {
        $ip = self::getClientIP();
        $key = $endpoint . '_' . md5($ip);
        $now = time();
        $windowStart = $now - $windowSeconds;
        
        try {
            // Limpiar registros antiguos
            Database::run(
                "DELETE FROM rate_limits WHERE identifier=? AND created_at < FROM_UNIXTIME(?)",
                [$key, $windowStart]
            );
            
            // Contar requests en la ventana
            $count = Database::get(
                "SELECT COUNT(*) as cnt FROM rate_limits WHERE identifier=? AND created_at >= FROM_UNIXTIME(?)",
                [$key, $windowStart]
            );
            
            $requests = (int)($count['cnt'] ?? 0);
            
            if ($requests >= $maxRequests) {
                http_response_code(429);
                header('Retry-After: ' . $windowSeconds);
                header('X-RateLimit-Limit: ' . $maxRequests);
                header('X-RateLimit-Remaining: 0');
                echo json_encode([
                    'success' => false,
                    'error' => 'Demasiadas solicitudes. Intenta de nuevo en ' . $windowSeconds . ' segundos.',
                    'code' => 'RATE_LIMIT_EXCEEDED'
                ]);
                exit;
            }
            
            // Registrar request
            Database::run(
                "INSERT INTO rate_limits (identifier, ip_address, endpoint) VALUES (?, ?, ?)",
                [$key, $ip, $endpoint]
            );
            
            // Headers informativos
            header('X-RateLimit-Limit: ' . $maxRequests);
            header('X-RateLimit-Remaining: ' . ($maxRequests - $requests - 1));
            
        } catch (Exception $e) {
            // Si falla el rate limiting, no bloquear (fail open)
            error_log('[RateLimit] Error: ' . $e->getMessage());
        }
    }
    
    /**
     * Rate limit estricto para login (5 intentos por 15 min)
     */
    public static function checkLogin(): void {
        self::check('login', 5, 900);
    }
    
    /**
     * Rate limit para registro (3 por hora)
     */
    public static function checkRegister(): void {
        self::check('register', 3, 3600);
    }
    
    /**
     * Rate limit para reset password (3 por hora)
     */
    public static function checkPasswordReset(): void {
        self::check('password_reset', 3, 3600);
    }
    
    /**
     * Rate limit general para API (100 por minuto)
     */
    public static function checkAPI(): void {
        self::check('api', 100, 60);
    }
    
    private static function getClientIP(): string {
        $headers = ['HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'HTTP_X_REAL_IP', 'REMOTE_ADDR'];
        foreach ($headers as $h) {
            if (!empty($_SERVER[$h])) {
                $ip = trim(explode(',', $_SERVER[$h])[0]);
                if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                    return $ip;
                }
            }
        }
        return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    }
}
