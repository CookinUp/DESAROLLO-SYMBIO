<?php
/**
 * Notificar a superadmin cuando se crea/activa una licencia
 * Incluir con: require_once __DIR__.'/../config/notify-superadmin.php';
 */

function notifySuperAdminNewLicense(array $client, string $planName, string $status = 'demo'): void {
    $adminEmail = 'admin@cookinup.es';
    $subject = "🆕 Nueva licencia SYMBIO — {$client['company_name']}";

    $statusLabel = match($status) {
        'demo'   => '🟡 Demo (5 días)',
        'active' => '🟢 Activa',
        default  => ucfirst($status),
    };

    $fecha = date('d/m/Y H:i');
    $html = "
    <div style='font-family:Arial,sans-serif;max-width:600px;margin:0 auto;'>
      <div style='background:#1a1a1a;padding:20px;text-align:center;'>
        <img src='https://symbio.cookinup.es/logo-symbio.png' style='height:36px;filter:brightness(0) invert(1);' alt='SYMBIO'>
      </div>
      <div style='padding:24px;background:#fff;'>
        <h2 style='color:#c0392b;margin:0 0 16px;'>Nueva licencia registrada</h2>
        <table style='width:100%;border-collapse:collapse;font-size:14px;'>
          <tr><td style='padding:8px;background:#f9f6f3;font-weight:bold;width:40%'>Empresa</td><td style='padding:8px;border-bottom:1px solid #eee;'>" . htmlspecialchars($client['company_name']) . "</td></tr>
          <tr><td style='padding:8px;background:#f9f6f3;font-weight:bold;'>Email</td><td style='padding:8px;border-bottom:1px solid #eee;'>" . htmlspecialchars($client['email']) . "</td></tr>
          <tr><td style='padding:8px;background:#f9f6f3;font-weight:bold;'>Plan</td><td style='padding:8px;border-bottom:1px solid #eee;'>" . htmlspecialchars($planName) . "</td></tr>
          <tr><td style='padding:8px;background:#f9f6f3;font-weight:bold;'>Estado</td><td style='padding:8px;border-bottom:1px solid #eee;'>{$statusLabel}</td></tr>
          <tr><td style='padding:8px;background:#f9f6f3;font-weight:bold;'>Fecha</td><td style='padding:8px;'>{$fecha}</td></tr>
        </table>
        <div style='margin-top:20px;'>
          <a href='https://symbio.cookinup.es/superadmin/licenses' style='background:#c0392b;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;'>Ver en SYMBIO SuperAdmin</a>
        </div>
      </div>
      <div style='background:#f5f0eb;padding:12px;text-align:center;font-size:11px;color:#888;'>
        SYMBIO by CookinUp · Notificación automática
      </div>
    </div>";

    // Enviar email usando la clase Email existente
    try {
        // Usar el método send interno de Email (acceso via reflexión o método público)
        $headers = implode("\r\n", [
            'MIME-Version: 1.0',
            'Content-Type: text/html; charset=UTF-8',
            'From: SYMBIO by CookinUp <no.reply@cookinup.es>',
            'Reply-To: no.reply@cookinup.es',
        ]);
        mail($adminEmail, '=?UTF-8?B?' . base64_encode($subject) . '?=', $html, $headers);
    } catch (Throwable $e) {
        error_log('[NOTIFY_SA] Email error: ' . $e->getMessage());
    }

    // Crear notificación interna para superadmin
    try {
        $superadmin = Database::get("SELECT id FROM users WHERE role='superadmin' LIMIT 1");
        if ($superadmin) {
            // Verificar si existe columna 'data' y 'read'
            $cols = Database::all("SHOW COLUMNS FROM notifications");
            $colNames = array_column($cols, 'Field');
            $hasData = in_array('data', $colNames);
            $hasRead = in_array('read', $colNames);

            if ($hasData && $hasRead) {
                Database::run(
                    "INSERT INTO notifications (user_id, type, title, message, data, `read`, created_at) VALUES (?,?,?,?,?,0,NOW())",
                    [
                        $superadmin['id'],
                        'new_license',
                        "Nueva licencia: " . $client['company_name'],
                        "Plan: {$planName} · Estado: {$statusLabel} · Email: " . $client['email'],
                        json_encode(['client_id' => $client['id'] ?? null, 'plan' => $planName, 'status' => $status])
                    ]
                );
            } else {
                Database::run(
                    "INSERT INTO notifications (user_id, type, title, message, created_at) VALUES (?,?,?,?,NOW())",
                    [
                        $superadmin['id'],
                        'new_license',
                        "Nueva licencia: " . $client['company_name'],
                        "Plan: {$planName} · Estado: {$statusLabel} · Email: " . $client['email'],
                    ]
                );
            }
        }
    } catch (Throwable $e) {
        error_log('[NOTIFY_SA] DB error: ' . $e->getMessage());
    }
}
