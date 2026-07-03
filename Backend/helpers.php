<?php
// =============================================================================
// helpers.php  —  Shared utilities: CORS, JSON responses, auth
// =============================================================================

// ── CORS ─────────────────────────────────────────────────────────────────────
// Allow your Next.js dev server (port 3000) and any production domain.
function cors(): void {
    $allowed = [
        'http://localhost:3000',
        'http://localhost:5173',
        'http://127.0.0.1:3000',
        'http://rentalco.ct.ws',
        'https://rentalco.ct.ws',
    ];
    $origin  = $_SERVER['HTTP_ORIGIN'] ?? '';

    if (in_array($origin, $allowed, true)) {
        header("Access-Control-Allow-Origin: $origin");
        header('Access-Control-Allow-Credentials: true');
    } else {
        // Allow all in development; restrict in production
        header('Access-Control-Allow-Origin: *');
    }

    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Content-Type: application/json; charset=utf-8');

    // Answer preflight immediately
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

// ── JSON responses ────────────────────────────────────────────────────────────
function json_response(mixed $data, int $status = 200): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_error(string $message, int $status = 400): never {
    json_response(['error' => $message], $status);
}

// ── Request body ─────────────────────────────────────────────────────────────
function get_body(): array {
    $raw = file_get_contents('php://input');
    if (empty($raw)) return [];
    $data = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        json_error('Invalid JSON body', 400);
    }
    return $data ?? [];
}

// ── Auth ──────────────────────────────────────────────────────────────────────
// Sessions replace Supabase JWT when using the PHP backend.
// Call require_auth() on any protected endpoint.
// Call require_admin() on admin-only endpoints.

function start_session(): void {
    if (session_status() === PHP_SESSION_NONE) {
        session_set_cookie_params([
            'lifetime' => 86400 * 7,    // 7 days
            'path'     => '/',
            'secure'   => false,        // set true in production (HTTPS)
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();
    }
}

function current_user(): ?array {
    start_session();
    return $_SESSION['user'] ?? null;
}

function require_auth(): array {
    $user = current_user();
    if (!$user) {
        json_error('Unauthorised', 401);
    }
    return $user;
}

function require_admin(): array {
    $user = require_auth();
    if ($user['role'] !== 'admin') {
        json_error('Forbidden: admin only', 403);
    }
    return $user;
}

// ── Field mapping helpers ─────────────────────────────────────────────────────
// Convert snake_case DB rows → camelCase for the frontend

function vehicle_to_api(array $row): array {
    return [
        'id'              => $row['id'],
        'name'            => $row['name'],
        'category'        => $row['category'],
        'type'            => $row['type'],
        'status'          => $row['status'],
        'dailyRate'       => (float) $row['daily_rate'],
        'hourlyRate'      => (float) $row['hourly_rate'],
        'depositAmount'   => (float) $row['deposit_amount'],
        'image'           => $row['image'],
        'plateNumber'     => $row['plate_number'],
        'year'            => (int) $row['year'],
        'color'           => $row['color'],
        'engineSize'      => $row['engine_size'],
        'batteryRange'    => $row['battery_range'] !== null ? (int) $row['battery_range'] : null,
        'maxSpeed'        => (int) $row['max_speed'],
        'odometer'        => (int) $row['odometer'],
        'batteryHealth'   => $row['battery_health'] !== null ? (int) $row['battery_health'] : null,
        'lastMaintenance' => $row['last_maintenance'],
        'description'     => $row['description'],
        'bufferEndsAt'    => $row['buffer_ends_at'],
        'maintenanceLog'  => json_decode($row['maintenance_log'] ?? '[]', true) ?? [],
    ];
}

function addon_to_api(array $row): array {
    return [
        'id'           => $row['id'],
        'name'         => $row['name'],
        'description'  => $row['description'],
        'icon'         => $row['icon'],
        'pricePerDay'  => (float) $row['price_per_day'],
        'pricePerHour' => (float) $row['price_per_hour'],
        'totalStock'   => (int) $row['total_stock'],
        'rented'       => (int) $row['rented'],
    ];
}

function booking_to_api(array $row, array $addons = []): array {
    return [
        'id'              => $row['id'],
        'vehicleId'       => $row['vehicle_id'],
        'customerName'    => $row['customer_name'],
        'customerEmail'   => $row['customer_email'],
        'customerPhone'   => $row['customer_phone'],
        'startTime'       => $row['start_time'],
        'endTime'         => $row['end_time'],
        'rentalType'      => $row['rental_type'],
        'status'          => $row['status'],
        'addons'          => $addons,  // [{ addonId, qty }]
        'rentalFee'       => (float) $row['rental_fee'],
        'depositAmount'   => (float) $row['deposit_amount'],
        'depositStatus'   => $row['deposit_status'],
        'kycVerified'     => (bool) $row['kyc_verified'],
        'kycDocType'      => $row['kyc_doc_type'],
        'preRidePhotos'   => (int) $row['pre_ride_photos'],
        'postRidePhotos'  => (int) $row['post_ride_photos'],
        'stripePaymentId' => $row['stripe_payment_id'],
        'stripeDepositId' => $row['stripe_deposit_id'],
        'pickupNotes'     => $row['pickup_notes'],
        'returnNotes'     => $row['return_notes'],
        'damageReported'  => (bool) $row['damage_reported'],
        'damageAmount'    => (float) $row['damage_amount'],
        'lateFee'         => (float) $row['late_fee'],
        'qrScanned'       => (bool) $row['qr_scanned'],
        'checkedOutAt'    => $row['checked_out_at'],
        'returnedAt'      => $row['returned_at'],
        'bufferEndsAt'    => $row['buffer_ends_at'],
        'adminNotes'      => $row['admin_notes'],
    ];
}
