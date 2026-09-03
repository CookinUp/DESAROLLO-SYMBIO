<?php
define('APP_NAME', 'SYMBIO by CookinUp');
define('APP_VERSION', '1.0.0');
define('APP_ENV', 'production');
define('DB_HOST', 'localhost');
define('DB_PORT', 3306);
define('DB_NAME', 'g302224_symbio_db');
define('DB_USER', 'g302224_symbiouser');
define('DB_PASS', '20Febrero1976#');
define('JWT_SECRET', 'dT*6xRpK13J%UR1e084CK7$&BGNZz!kua1Yk!sv^5C8YYHuYb$BrGpN^y6ESJrA&');
define('JWT_REFRESH_SECRET', 'SYMBIOrefresh2026CookinUpJWT!yH8nQ4tS6uM1jE9');
define('JWT_EXPIRY', 28800);
define('JWT_REFRESH_EXPIRY', 2592000);
define('FRONTEND_URL', 'https://symbio.cookinup.es');
define('UPLOAD_DIR', '/home/g302224/symbio.cookinup.es/uploads/');
define('MINDEE_API_KEY', 'md_IgyRIj6Ih4ndtkuJYQXT0eystbet7tgeVsmju4Xlzf8');
define('UPLOAD_URL', 'https://symbio.cookinup.es/uploads/');
define('MAX_FILE_SIZE', 5 * 1024 * 1024);
define('ALLOWED_IMAGE_TYPES', ['image/jpeg','image/png','image/webp','image/gif']);
define('MAX_LOGIN_ATTEMPTS', 5);
define('LOCK_TIME_MINUTES', 15);
define('MAX_DEVICES_PER_USER', 3);
define('DEMO_DAYS', 5);
define('GRACE_PERIOD_DAYS', 3);

// VAPID Keys para Web Push Notifications
define('VAPID_PUBLIC_KEY', 'BMGDV606bJW6S3eB6dJyLigI4PM1YZTpw6O_emiNWdklA_RYIJiyo16pz0Qx1KiHsVWK86clo9sy_XIJ1H4l5OM');
define('VAPID_PRIVATE_KEY', 'D4CzMkr4Aelw8LP-ZBbhzhtLY4OIDOi7yelFCchrc2M');
define('VAPID_SUBJECT', 'mailto:admin@cookinup.es');
