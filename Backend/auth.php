<?php
// =============================================================================
// routes/auth.php  —  Authentication endpoints
//   POST /auth/login
//   POST /auth/signup
//   POST /auth/logout
//   POST /auth/demo-login
//   GET  /auth/me
// =============================================================================

$requiresEnv = __DIR__ . '/env.php';
require_once $requiresEnv;

$db = get_db();

// ── GET /auth/me ──────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/auth/me') {
    $user = current_user();
    if (!$user) json_error('Not authenticated', 401);
    json_response($user);
}

// ── POST /auth/logout ─────────────────────────────────────────────────────────
if ($method === 'POST' && $path === '/auth/logout') {
    start_session();
    $_SESSION = [];
    session_destroy();
    json_response(['ok' => true]);
}

// ── POST /auth/login ──────────────────────────────────────────────────────────
if ($method === 'POST' && $path === '/auth/login') {
    $body     = get_body();
    $email    = trim($body['email'] ?? '');
    $password = $body['password'] ?? '';

    if (!$email || !$password) {
        json_error('Email and password are required');
    }

    $stmt = $db->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password'])) {
        json_error('Invalid email or password', 401);
    }

    start_session();
    $_SESSION['user'] = [
        'id'    => $user['id'],
        'email' => $user['email'],
        'role'  => $user['role'],
    ];

    json_response([
        'id'    => $user['id'],
        'email' => $user['email'],
        'role'  => $user['role'],
    ]);
}

// ── POST /auth/signup ─────────────────────────────────────────────────────────
if ($method === 'POST' && $path === '/auth/signup') {
    $body      = get_body();
    $email     = trim($body['email'] ?? '');
    $password  = $body['password'] ?? '';
    $role      = $body['role'] ?? 'customer';
    $adminCode = $body['adminCode'] ?? '';

    if (!$email || !$password) {
        json_error('Email and password are required');
    }
    if (strlen($password) < 6) {
        json_error('Password must be at least 6 characters');
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        json_error('Invalid email address');
    }
    if (!in_array($role, ['customer', 'admin'], true)) {
        json_error('Invalid role');
    }

    // Validate admin code
    $validAdminCode = (string) env('ADMIN_CODE', 'ADMIN2026');
    if ($role === 'admin' && $adminCode !== $validAdminCode) {
        json_error('Invalid admin access code', 403);
    }

    // Check for duplicate email
    $stmt = $db->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        json_error('An account with this email already exists', 409);
    }

    $hash = password_hash($password, PASSWORD_BCRYPT);
    $stmt = $db->prepare('INSERT INTO users (email, password, role) VALUES (?, ?, ?)');
    $stmt->execute([$email, $hash, $role]);
    $newId = (int) $db->lastInsertId();

    start_session();
    $_SESSION['user'] = ['id' => $newId, 'email' => $email, 'role' => $role];

    json_response(['id' => $newId, 'email' => $email, 'role' => $role], 201);
}

// ── POST /auth/demo-login ─────────────────────────────────────────────────────
// Provisions or retrieves the demo accounts and logs them in.
if ($method === 'POST' && $path === '/auth/demo-login') {
    $body = get_body();
    $role = $body['role'] ?? 'customer';

    if (!in_array($role, ['customer', 'admin'], true)) {
        json_error('Invalid role');
    }

    $email    = $role === 'admin' ? 'admin@rentalco.com' : 'customer@rentalco.com';
    $password = $role === 'admin' ? 'admin1234' : 'demo1234';

    // Find or create demo user
    $stmt = $db->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user) {
        $hash = password_hash($password, PASSWORD_BCRYPT);
        $stmt = $db->prepare('INSERT INTO users (email, password, role) VALUES (?, ?, ?)');
        $stmt->execute([$email, $hash, $role]);
        $userId = (int) $db->lastInsertId();
        $user   = ['id' => $userId, 'email' => $email, 'role' => $role];
    }

    start_session();
    $_SESSION['user'] = [
        'id'    => $user['id'],
        'email' => $user['email'],
        'role'  => $user['role'],
    ];

    json_response([
        'id'    => $user['id'],
        'email' => $user['email'],
        'role'  => $user['role'],
    ]);
}

json_error('Not Found', 404);
