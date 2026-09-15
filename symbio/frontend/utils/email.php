<?php
class Email {
    private static string $logoSymbio = 'https://symbio.cookinup.es/logo-symbio.png';
    private static string $logoCookinup = 'https://symbio.cookinup.es/logo-cookinup.png';

    private static function baseTemplate(string $content): string {
        $year = date('Y');
        $ls = self::$logoSymbio;
        $lc = self::$logoCookinup;
        return "<!DOCTYPE html>
<html lang='es'>
<head>
<meta charset='UTF-8'>
<meta name='viewport' content='width=device-width,initial-scale=1'>
<title>SYMBIO by CookinUp</title>
<style>
  body{margin:0;padding:0;background:#f5f0eb;font-family:Arial,Helvetica,sans-serif;}
  .wrapper{width:100%;background:#f5f0eb;padding:40px 20px;box-sizing:border-box;}
  .container{max-width:620px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);}
  .header{background:#ffffff !important;padding:32px 48px;text-align:center;border-bottom:3px solid #c0392b;}
  .header img{display:block;margin:0 auto;max-width:280px;height:auto;background:#ffffff;padding:8px;border-radius:8px;}
  @media (prefers-color-scheme: dark) {
    .header{background:#ffffff !important;}
    .header img{background:#ffffff !important;}
    .container{background:#ffffff !important;}
    body{background:#f5f0eb !important;}
  }
  .body{padding:44px 48px;color:#333333;line-height:1.75;font-size:15px;}
  .body h2{color:#1a1a1a;font-size:24px;margin:0 0 16px;font-weight:700;}
  .body p{margin:0 0 16px;}
  .btn-wrap{text-align:center;margin:36px 0;}
  .btn{display:inline-block;background:#c0392b;color:#ffffff!important;padding:16px 44px;border-radius:10px;text-decoration:none;font-weight:700;font-size:16px;letter-spacing:0.3px;}
  .info-box{background:#f9f5f0;border-left:4px solid #c0392b;padding:18px 22px;border-radius:0 10px 10px 0;margin:20px 0;}
  .url-box{background:#f5f5f5;border-radius:8px;padding:12px 16px;font-size:12px;color:#666;word-break:break-all;margin-top:10px;}
  .footer{background:#f5f0eb;padding:32px 48px;text-align:center;border-top:1px solid #e8ddd4;}
  .footer img{display:block;margin:0 auto 16px;max-width:180px;height:auto;}
  .footer p{color:#888;font-size:12px;margin:0;line-height:1.7;}
  .footer a{color:#c0392b;text-decoration:none;font-weight:600;}
  .divider{height:1px;background:#eeeeee;margin:24px 0;}
  .red-bar{height:4px;background:#c0392b;}
</style>
</head>
<body>
<div class='wrapper'>
  <div class='container'>
    <div class='red-bar'></div>
    <div class='header' bgcolor='#ffffff'>
      <img src='$ls' alt='SYMBIO by CookinUp' style='background:#ffffff;padding:8px;border-radius:8px;'>
    </div>
    <div class='body'>$content</div>
    <div class='footer'>
      <img src='$lc' alt='CookinUp'>
      <div class='divider'></div>
      <p>Este email ha sido enviado por <strong>SYMBIO by CookinUp</strong>.<br>
      ¿Necesitas ayuda? <a href='mailto:soporte@cookinup.es'>soporte@cookinup.es</a><br>
      Para contratar o cambiar de plan: <a href='mailto:admin@cookinup.es'>admin@cookinup.es</a><br>
      &copy; $year CookinUp · Todos los derechos reservados</p>
    </div>
    <div class='red-bar'></div>
  </div>
</div>
</body>
</html>";
    }

    private static function sendMail(string $to, string $subject, string $html): bool {
        // Usar mail() de PHP que pasa por MailChannels (mismo relay que el webmail)
        $boundary = md5(time());
        $headers = implode("\r\n", [
            'MIME-Version: 1.0',
            'Content-Type: text/html; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            'From: =?UTF-8?B?Q29va2luJ1Vw?= <no.reply@cookinup.es>',
            'Sender: no.reply@cookinup.es',
            'Reply-To: no.reply@cookinup.es',
            'X-Mailer: PHP/' . PHP_VERSION,
        ]);
        $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
        $encodedBody = chunk_split(base64_encode($html));
        $result = mail($to, $encodedSubject, $encodedBody, $headers, '-f no.reply@cookinup.es');
        error_log("[MAIL] To:$to Result:" . ($result ? 'OK' : 'FAIL'));
        return $result;
    }

    private static function send(string $to, string $subject, string $content): bool {
        if (APP_ENV === 'development') { error_log("[EMAIL DEV] To:$to Subject:$subject"); return true; }
        return self::sendMail($to, $subject, self::baseTemplate($content));
    }

    public static function sendVerification(string $to, string $name, string $token): bool {
        $url = FRONTEND_URL . '/verify-email?token=' . $token;
        return self::send($to, '¡Bienvenido a SYMBIO! Verifica tu email', "
            <h2>¡Bienvenido a SYMBIO, $name! 🎉</h2>
            <p>Gracias por registrarte. Para activar tu cuenta y comenzar tu <strong>demo gratuita de 5 días</strong>, necesitas verificar tu dirección de email.</p>
            <div class='btn-wrap'><a href='$url' class='btn'>✓ Verificar mi email</a></div>
            <div class='info-box'>
                <strong>Tu demo incluye acceso completo a:</strong><br>
                · Fichas técnicas con escandallos<br>
                · Gestión de ingredientes y proveedores<br>
                · Recetas base con cálculo de costes<br>
                · Sin tarjeta de crédito requerida
            </div>
            <p style='color:#888;font-size:13px;'>⏱ Este enlace es válido durante 24 horas.</p>
            <div class='url-box'>Si el botón no funciona, copia este enlace:<br>$url</div>
        ");
    }

    public static function sendPasswordReset(string $to, string $name, string $token): bool {
        $url = FRONTEND_URL . '/reset-password?token=' . $token;
        return self::send($to, 'Recuperar contraseña — SYMBIO', "
            <h2>Recuperar contraseña</h2>
            <p>Hola <strong>$name</strong>, hemos recibido una solicitud para restablecer la contraseña de tu cuenta SYMBIO.</p>
            <div class='btn-wrap'><a href='$url' class='btn'>Restablecer contraseña</a></div>
            <div class='info-box'>⚠️ Si no solicitaste este cambio, ignora este email. Tu contraseña no cambiará.</div>
            <p style='color:#888;font-size:13px;'>⏱ Este enlace es válido durante 1 hora.</p>
            <div class='url-box'>O copia este enlace:<br>$url</div>
        ");
    }

    public static function sendLicenseActivated(string $to, string $name, string $planName): bool {
        $url = FRONTEND_URL . '/dashboard';
        return self::send($to, '¡Tu licencia SYMBIO ha sido activada!', "
            <h2>¡Tu licencia ha sido activada! 🚀</h2>
            <p>Hola <strong>$name</strong>, tu licencia <strong>$planName</strong> ha sido activada correctamente.</p>
            <div class='btn-wrap'><a href='$url' class='btn'>Acceder a SYMBIO</a></div>
            <p>Para cualquier consulta sobre tu plan: <a href='mailto:admin@cookinup.es' style='color:#c0392b;'>admin@cookinup.es</a></p>
        ");
    }

    public static function sendLicenseSuspended(string $to, string $name): bool {
        return self::send($to, 'Tu licencia SYMBIO ha sido suspendida', "
            <h2>Licencia suspendida</h2>
            <p>Hola <strong>$name</strong>, tu licencia SYMBIO ha sido suspendida temporalmente.</p>
            <p>Para reactivarla contacta con nosotros:</p>
            <div class='btn-wrap'><a href='mailto:admin@cookinup.es' class='btn'>Contactar con CookinUp</a></div>
        ");
    }

    public static function sendLicenseExpiringSoon(string $to, string $name, string $planName, string $expiryDate, int $daysLeft): bool {
        $url = FRONTEND_URL . '/dashboard/licencia';
        return self::send($to, "Tu licencia SYMBIO vence en $daysLeft dias", "
            <h2>Tu licencia vence pronto</h2>
            <p>Hola <strong>$name</strong>, tu licencia <strong>$planName</strong> vencera el <strong>$expiryDate</strong> ($daysLeft dias).</p>
            <div class='info-box'>Para continuar usando SYMBIO sin interrupciones, renueva tu licencia antes de esa fecha.</div>
            <div class='btn-wrap'><a href='$url' class='btn'>Ver mi licencia</a></div>
            <p>Para renovar o cambiar de plan: <a href='mailto:admin@cookinup.es' style='color:#c0392b;'>admin@cookinup.es</a></p>
        ");
    }

    public static function sendLicenseExpired(string $to, string $name, string $planName): bool {
        return self::send($to, 'Tu licencia SYMBIO ha expirado', "
            <h2>Licencia expirada</h2>
            <p>Hola <strong>$name</strong>, tu licencia <strong>$planName</strong> ha expirado.</p>
            <div class='info-box'>Tienes un periodo de gracia de 3 dias para renovar y recuperar el acceso completo.</div>
            <div class='btn-wrap'><a href='mailto:admin@cookinup.es' class='btn'>Renovar licencia</a></div>
        ");
    }

    public static function sendLicenseGracePeriodEnding(string $to, string $name): bool {
        return self::send($to, 'Ultimo aviso — Tu acceso a SYMBIO se bloqueara manana', "
            <h2>Ultimo aviso</h2>
            <p>Hola <strong>$name</strong>, tu periodo de gracia termina manana.</p>
            <p>Si no renuevas tu licencia, tu cuenta quedara bloqueada.</p>
            <div class='btn-wrap'><a href='mailto:admin@cookinup.es' class='btn'>Contactar ahora</a></div>
        ");
    }

    public static function sendPaymentReminder(string $to, string $name, string $planName, float $amount, string $dueDate): bool {
        $amountStr = number_format($amount, 2, ',', '.') . ' EUR';
        return self::send($to, "Recordatorio de pago — SYMBIO $planName", "
            <h2>Recordatorio de pago</h2>
            <p>Hola <strong>$name</strong>, tienes un pago pendiente:</p>
            <div class='info-box'>
                <strong>Plan:</strong> $planName<br>
                <strong>Importe:</strong> $amountStr<br>
                <strong>Fecha limite:</strong> $dueDate
            </div>
            <p>Para realizar el pago: <a href='mailto:admin@cookinup.es' style='color:#c0392b;'>admin@cookinup.es</a></p>
        ");
    }

    public static function sendWelcomeNewUser(string $to, string $name, string $companyName, string $role): bool {
        $url = FRONTEND_URL . '/login';
        $roleLabel = ['admin'=>'Administrador','chef'=>'Chef','staff'=>'Staff'][$role] ?? $role;
        return self::send($to, "Bienvenido a SYMBIO — $companyName", "
            <h2>Bienvenido a SYMBIO, $name!</h2>
            <p>Has sido anadido como <strong>$roleLabel</strong> en <strong>$companyName</strong>.</p>
            <div class='info-box'>Ya puedes acceder a SYMBIO con tu email y la contrasena que te ha proporcionado tu administrador.</div>
            <div class='btn-wrap'><a href='$url' class='btn'>Acceder a SYMBIO</a></div>
        ");
    }

    public static function sendDemoStarted(string $to, string $name): bool {
        $url = FRONTEND_URL . '/dashboard';
        return self::send($to, 'Tu demo de SYMBIO ha comenzado!', "
            <h2>Tu demo ha comenzado, $name!</h2>
            <p>Tienes <strong>5 dias</strong> para explorar todas las funcionalidades de SYMBIO.</p>
            <div class='info-box'>
                <strong>Que puedes hacer durante la demo?</strong><br>
                Fichas tecnicas, escandallos, cartas, operativas y mucho mas.
            </div>
            <div class='btn-wrap'><a href='$url' class='btn'>Empezar ahora</a></div>
            <p>Dudas: <a href='mailto:admin@cookinup.es' style='color:#c0392b;'>admin@cookinup.es</a></p>
        ");
    }

}