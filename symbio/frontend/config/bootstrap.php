<?php
error_reporting(E_ALL);ini_set('display_errors',0);ini_set('log_errors',1);
require_once __DIR__.'/config.php';
require_once __DIR__.'/database.php';
require_once __DIR__.'/../middleware/cors.php';
require_once __DIR__.'/../middleware/rateLimit.php';
require_once __DIR__.'/../middleware/auth.php';
require_once __DIR__.'/../utils/jwt.php';
require_once __DIR__.'/../utils/response.php';
require_once __DIR__.'/../utils/helpers.php';
require_once __DIR__.'/../utils/email.php';
