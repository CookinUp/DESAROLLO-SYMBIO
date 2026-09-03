<?php
class Database {
    private static ?PDO $pdo = null;
    public static function connect(): PDO {
        if (self::$pdo) return self::$pdo;
        $dsn = 'mysql:host='.DB_HOST.';port='.DB_PORT.';dbname='.DB_NAME.';charset=utf8mb4';
        self::$pdo = new PDO($dsn, DB_USER, DB_PASS, [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_EMULATE_PREPARES=>false,PDO::MYSQL_ATTR_INIT_COMMAND=>"SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci"]);
        return self::$pdo;
    }
    public static function get(string $sql, array $params=[]): ?array { $s=self::connect()->prepare($sql);$s->execute($params);$r=$s->fetch();return $r?:null; }
    public static function all(string $sql, array $params=[]): array { $s=self::connect()->prepare($sql);$s->execute($params);return $s->fetchAll(); }
    public static function run(string $sql, array $params=[]): \PDOStatement { $s=self::connect()->prepare($sql);$s->execute($params);return $s; }
    public static function lastInsertId(): string { return self::connect()->lastInsertId(); }
    public static function beginTransaction(): void { self::connect()->beginTransaction(); }
    public static function commit(): void { self::connect()->commit(); }
    public static function rollback(): void { if(self::connect()->inTransaction())self::connect()->rollBack(); }
}
