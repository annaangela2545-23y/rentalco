<?php
// =============================================================================
// routes/users.php
//   GET /users  — list users (admin only)
// =============================================================================

$db = get_db();

if ($method === 'GET') {
    require_admin();

    $stmt = $db->query('
        SELECT id, email, role, created_at, updated_at
        FROM users
        ORDER BY id ASC
    ');

    json_response($stmt->fetchAll());
}

json_error('Method not allowed', 405);
