<?php
// =============================================================================
// routes/bookings.php
//   GET  /bookings       — list all (admin sees all; customer sees own)
//   POST /bookings       — create booking + its addons
//   PUT  /bookings/{id}  — update booking
// =============================================================================

$method = isset($method) ? $method : ($_SERVER['REQUEST_METHOD'] ?? 'GET');
$id     = isset($id) ? $id : null;

$db   = get_db();
$user = require_auth();

// ── Helper: load addons for a set of booking ids ──────────────────────────────
function load_booking_addons(PDO $db, array $booking_ids): array {
    if (empty($booking_ids)) return [];

    $placeholders = implode(',', array_fill(0, count($booking_ids), '?'));
    $stmt = $db->prepare(
        "SELECT booking_id, addon_id, qty FROM booking_addons WHERE booking_id IN ($placeholders)"
    );
    $stmt->execute($booking_ids);

    $map = [];
    foreach ($stmt->fetchAll() as $row) {
        $map[$row['booking_id']][] = [
            'addonId' => $row['addon_id'],
            'qty'     => (int) $row['qty'],
        ];
    }
    return $map;
}

// ── GET /bookings ─────────────────────────────────────────────────────────────
if ($method === 'GET' && $id === null) {
    if ($user['role'] === 'admin') {
        $rows = $db->query('SELECT * FROM bookings ORDER BY id ASC')->fetchAll();
    } else {
        $stmt = $db->prepare('SELECT * FROM bookings WHERE customer_email = ? ORDER BY id ASC');
        $stmt->execute([$user['email']]);
        $rows = $stmt->fetchAll();
    }

    $ids    = array_column($rows, 'id');
    $addons = load_booking_addons($db, $ids);

    $result = array_map(function ($row) use ($addons) {
        return booking_to_api($row, $addons[$row['id']] ?? []);
    }, $rows);

    json_response($result);
}

// ── POST /bookings ────────────────────────────────────────────────────────────
if ($method === 'POST' && $id === null) {
    $b = get_body();

    $required = ['id', 'vehicleId', 'customerName', 'customerEmail',
                 'startTime', 'endTime', 'rentalType',
                 'rentalFee', 'depositAmount'];
    foreach ($required as $field) {
        if (!isset($b[$field])) json_error("Missing required field: $field");
    }

    // Non-admins can only book for themselves
    if ($user['role'] !== 'admin' && $b['customerEmail'] !== $user['email']) {
        json_error('You can only create bookings for your own account', 403);
    }

    $db->beginTransaction();
    try {
        $sql = '
            INSERT INTO bookings
                (id, vehicle_id, customer_name, customer_email, customer_phone,
                 start_time, end_time, rental_type, status,
                 rental_fee, deposit_amount, deposit_status,
                 kyc_verified, kyc_doc_type, pre_ride_photos, post_ride_photos,
                 stripe_payment_id, stripe_deposit_id,
                 pickup_notes, return_notes,
                 damage_reported, damage_amount, late_fee, qr_scanned,
                 checked_out_at, returned_at, buffer_ends_at, admin_notes)
            VALUES
                (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ';
        $stmt = $db->prepare($sql);
        $stmt->execute([
            $b['id'],
            $b['vehicleId'],
            $b['customerName'],
            $b['customerEmail'],
            $b['customerPhone']    ?? null,
            $b['startTime'],
            $b['endTime'],
            $b['rentalType'],
            $b['status']           ?? 'upcoming',
            $b['rentalFee'],
            $b['depositAmount'],
            $b['depositStatus']    ?? 'held',
            $b['kycVerified']      ?? 0,
            $b['kycDocType']       ?? '',
            $b['preRidePhotos']    ?? 0,
            $b['postRidePhotos']   ?? 0,
            $b['stripePaymentId']  ?? '',
            $b['stripeDepositId']  ?? '',
            $b['pickupNotes']      ?? '',
            $b['returnNotes']      ?? '',
            $b['damageReported']   ?? 0,
            $b['damageAmount']     ?? 0,
            $b['lateFee']          ?? 0,
            $b['qrScanned']        ?? 0,
            $b['checkedOutAt']     ?? null,
            $b['returnedAt']       ?? null,
            $b['bufferEndsAt']     ?? null,
            $b['adminNotes']       ?? null,
        ]);

        // Insert addon lines
        $addons = $b['addons'] ?? [];
        if (!empty($addons)) {
            $addonStmt = $db->prepare(
                'INSERT INTO booking_addons (booking_id, addon_id, qty) VALUES (?, ?, ?)'
            );
            foreach ($addons as $addon) {
                $addonStmt->execute([$b['id'], $addon['addonId'], $addon['qty']]);
            }
        }

        $db->commit();
    } catch (PDOException $e) {
        $db->rollBack();
        if ($e->getCode() === '23000') json_error('Booking ID already exists', 409);
        throw $e;
    }

    // Return full booking with addons
    $stmt = $db->prepare('SELECT * FROM bookings WHERE id = ?');
    $stmt->execute([$b['id']]);
    $row         = $stmt->fetch();
    $addonsMap   = load_booking_addons($db, [$b['id']]);

    json_response(booking_to_api($row, $addonsMap[$b['id']] ?? []), 201);
}

// ── PUT /bookings/{id} ────────────────────────────────────────────────────────
if ($method === 'PUT' && $id !== null) {
    $b = get_body();

    // Customers can only update their own bookings
    if ($user['role'] !== 'admin') {
        $stmt = $db->prepare('SELECT customer_email FROM bookings WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) json_error('Booking not found', 404);
        if ($row['customer_email'] !== $user['email']) json_error('Forbidden', 403);
    }

    $allowed = [
        'status'          => 'status',
        'depositStatus'   => 'deposit_status',
        'kycVerified'     => 'kyc_verified',
        'kycDocType'      => 'kyc_doc_type',
        'preRidePhotos'   => 'pre_ride_photos',
        'postRidePhotos'  => 'post_ride_photos',
        'stripePaymentId' => 'stripe_payment_id',
        'stripeDepositId' => 'stripe_deposit_id',
        'pickupNotes'     => 'pickup_notes',
        'returnNotes'     => 'return_notes',
        'damageReported'  => 'damage_reported',
        'damageAmount'    => 'damage_amount',
        'lateFee'         => 'late_fee',
        'qrScanned'       => 'qr_scanned',
        'checkedOutAt'    => 'checked_out_at',
        'returnedAt'      => 'returned_at',
        'bufferEndsAt'    => 'buffer_ends_at',
        'adminNotes'      => 'admin_notes',
        'rentalFee'       => 'rental_fee',
    ];

    $sets   = [];
    $values = [];

    foreach ($allowed as $camel => $snake) {
        if (array_key_exists($camel, $b)) {
            $sets[]   = "$snake = ?";
            $values[] = $b[$camel];
        }
    }

    if (empty($sets)) json_error('No fields to update');

    $values[] = $id;
    $stmt = $db->prepare('UPDATE bookings SET ' . implode(', ', $sets) . ' WHERE id = ?');
    $stmt->execute($values);

    if ($stmt->rowCount() === 0) {
        $check = $db->prepare('SELECT id FROM bookings WHERE id = ?');
        $check->execute([$id]);
        if (!$check->fetch()) json_error('Booking not found', 404);
    }

    $stmt = $db->prepare('SELECT * FROM bookings WHERE id = ?');
    $stmt->execute([$id]);
    $row       = $stmt->fetch();
    $addonsMap = load_booking_addons($db, [$id]);

    json_response(booking_to_api($row, $addonsMap[$id] ?? []));
}

json_error('Method not allowed', 405);
