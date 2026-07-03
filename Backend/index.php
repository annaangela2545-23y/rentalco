<?php
// =============================================================================
// index.php  —  Front controller / router
// Place at: htdocs/rentalco/index.php
//
// Handles every route the frontend calls:
//   GET  /rentalco/health
//   POST /rentalco/auth/login
//   POST /rentalco/auth/signup
//   POST /rentalco/auth/logout
//   POST /rentalco/auth/demo-login
//   GET  /rentalco/auth/me
//   GET  /rentalco/users
//   GET  /rentalco/vehicles
//   POST /rentalco/vehicles
//   GET  /rentalco/vehicles/{id}
//   PUT  /rentalco/vehicles/{id}
//   DEL  /rentalco/vehicles/{id}
//   GET  /rentalco/bookings
//   POST /rentalco/bookings
//   PUT  /rentalco/bookings/{id}
//   GET  /rentalco/addons
//   POST /rentalco/addons
//   PUT  /rentalco/addons/{id}
// =============================================================================

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/helpers.php';

cors();

// Parse path after /rentalco/
$request_uri  = $_SERVER['REQUEST_URI'];
$script_name  = dirname($_SERVER['SCRIPT_NAME']); // e.g. /rentalco
$path         = '/' . ltrim(str_replace($script_name, '', strtok($request_uri, '?')), '/');
$method       = $_SERVER['REQUEST_METHOD'];

// ── Route dispatch ────────────────────────────────────────────────────────────

// GET /health
if ($method === 'GET' && $path === '/health') {
    json_response(['status' => 'ok', 'ts' => date('c')]);
}

// ── Auth routes ───────────────────────────────────────────────────────────────
if (str_starts_with($path, '/auth')) {
    require __DIR__ . '/auth.php';
    exit;
}

// ── Users ─────────────────────────────────────────────────────────────────────
if ($path === '/users') {
    require __DIR__ . '/users.php';
    exit;
}

// ── Vehicles ──────────────────────────────────────────────────────────────────
if (preg_match('#^/vehicles(?:/([^/]+))?$#', $path, $m)) {
    $id = $m[1] ?? null;
    require __DIR__ . '/vehicles.php';
    exit;
}

// ── Bookings ──────────────────────────────────────────────────────────────────
if (preg_match('#^/bookings(?:/([^/]+))?$#', $path, $m)) {
    $id = $m[1] ?? null;
    require __DIR__ . '/bookings.php';
    exit;
}

// ── Add-ons ───────────────────────────────────────────────────────────────────
if (preg_match('#^/addons(?:/([^/]+))?$#', $path, $m)) {
    $id = $m[1] ?? null;
    require __DIR__ . '/addons.php';
    exit;
}

json_error('Not Found', 404);
