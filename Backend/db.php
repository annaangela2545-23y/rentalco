<?php
// =============================================================================
// db.php  —  PostgreSQL connection (Supabase)
// Reads connection details from Backend/.env or Backend/.env.local.
// =============================================================================

require_once __DIR__ . '/env.php';

function resolve_db_config(): array {
    $databaseUrl = trim((string) env('DATABASE_URL', ''));
    if ($databaseUrl !== '') {
        $parts = parse_url($databaseUrl);
        if ($parts !== false && isset($parts['host'])) {
            parse_str($parts['query'] ?? '', $query);

            return [
                'host'    => $parts['host'],
                'port'    => isset($parts['port']) ? (int) $parts['port'] : 5432,
                'name'    => ltrim($parts['path'] ?? '/postgres', '/'),
                'user'    => rawurldecode($parts['user'] ?? 'postgres'),
                'pass'    => rawurldecode($parts['pass'] ?? ''),
                'sslmode' => strtolower((string) ($query['sslmode'] ?? env('DB_SSLMODE', 'require'))),
            ];
        }
    }

    return [
        'host'    => trim((string) env('SUPABASE_DB_HOST', env('DB_HOST', ''))),
        'port'    => (int) env('SUPABASE_DB_PORT', env('DB_PORT', 5432)),
        'name'    => trim((string) env('SUPABASE_DB_NAME', env('DB_NAME', 'postgres'))),
        'user'    => trim((string) env('SUPABASE_DB_USER', env('DB_USER', 'postgres'))),
        'pass'    => (string) env('SUPABASE_DB_PASSWORD', env('DB_PASS', '')),
        'sslmode' => strtolower((string) env('SUPABASE_DB_SSLMODE', env('DB_SSLMODE', 'require'))),
    ];
}

function get_db(): PDO {
    static $pdo = null;

    if ($pdo !== null) {
        return $pdo;
    }

    $config = resolve_db_config();
    if ($config['host'] === '') {
        http_response_code(500);
        die(json_encode([
            'error' => 'Database connection is not configured. Set DATABASE_URL or SUPABASE_DB_* in Backend/.env.',
        ]));
    }

    $dsn = sprintf(
        'pgsql:host=%s;port=%d;dbname=%s',
        $config['host'],
        $config['port'],
        $config['name']
    );

    if ($config['sslmode'] !== '') {
        $dsn .= ';sslmode=' . $config['sslmode'];
    }

    try {
        $pdo = new PDO($dsn, $config['user'], $config['pass'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);

        $pdo->exec("SET client_encoding TO 'UTF8'");
    } catch (PDOException $e) {
        http_response_code(500);
        die(json_encode(['error' => 'Database connection failed: ' . $e->getMessage()]));
    }

    return $pdo;
}
