<?php
// =============================================================================
// routes/vehicles.php
//   GET    /vehicles          — list all
//   POST   /vehicles          — create  (admin only)
//   GET    /vehicles/{id}     — single vehicle
//   PUT    /vehicles/{id}     — update  (admin only)
//   DELETE /vehicles/{id}     — delete  (admin only)
// =============================================================================

$db = get_db();

// Ensure `$method` and `$id` exist when this file is required from the
// front controller (`index.php`). This prevents static analyzers (and any
// accidental direct includes) from reporting undefined variable errors.
$method = $method ?? $_SERVER['REQUEST_METHOD'];
$id = $id ?? null;

// ── GET /vehicles ─────────────────────────────────────────────────────────────
if ($method === 'GET' && $id === null) {
    $rows = $db->query('SELECT * FROM vehicles ORDER BY id ASC')->fetchAll();
    json_response(array_map('vehicle_to_api', $rows));
}

// ── GET /vehicles/{id} ────────────────────────────────────────────────────────
if ($method === 'GET' && $id !== null) {
    $stmt = $db->prepare('SELECT * FROM vehicles WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) json_error('Vehicle not found', 404);
    json_response(vehicle_to_api($row));
}

// ── POST /vehicles ────────────────────────────────────────────────────────────
if ($method === 'POST' && $id === null) {
    require_admin();
    $b = get_body();

    $required = ['id', 'name', 'category', 'type', 'dailyRate', 'hourlyRate',
                 'depositAmount', 'plateNumber', 'year', 'maxSpeed',
                 'odometer', 'lastMaintenance'];
    foreach ($required as $field) {
        if (!isset($b[$field])) json_error("Missing required field: $field");
    }

    $sql = '
        INSERT INTO vehicles
            (id, name, category, type, status, daily_rate, hourly_rate,
             deposit_amount, image, plate_number, year, color, engine_size,
             battery_range, max_speed, odometer, battery_health,
             last_maintenance, description, buffer_ends_at, maintenance_log)
        VALUES
            (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ';

    try {
        $stmt = $db->prepare($sql);
        $stmt->execute([
            $b['id'],
            $b['name'],
            $b['category'],
            $b['type'],
            $b['status']          ?? 'available',
            $b['dailyRate'],
            $b['hourlyRate'],
            $b['depositAmount'],
            $b['image']           ?? null,
            $b['plateNumber'],
            $b['year'],
            $b['color']           ?? null,
            $b['engineSize']      ?? null,
            $b['batteryRange']    ?? null,
            $b['maxSpeed'],
            $b['odometer'],
            $b['batteryHealth']   ?? null,
            $b['lastMaintenance'],
            $b['description']     ?? null,
            $b['bufferEndsAt']    ?? null,
            json_encode($b['maintenanceLog'] ?? []),
        ]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            json_error('Vehicle ID or plate number already exists', 409);
        }
        throw $e;
    }

    $stmt = $db->prepare('SELECT * FROM vehicles WHERE id = ?');
    $stmt->execute([$b['id']]);
    json_response(vehicle_to_api($stmt->fetch()), 201);
}

// ── PUT /vehicles/{id} ────────────────────────────────────────────────────────
if ($method === 'PUT' && $id !== null) {
    require_admin();
    $b = get_body();

    // Build SET clause dynamically from only the fields sent
    $allowed = [
        'name'            => 'name',
        'category'        => 'category',
        'type'            => 'type',
        'status'          => 'status',
        'dailyRate'       => 'daily_rate',
        'hourlyRate'      => 'hourly_rate',
        'depositAmount'   => 'deposit_amount',
        'image'           => 'image',
        'plateNumber'     => 'plate_number',
        'year'            => 'year',
        'color'           => 'color',
        'engineSize'      => 'engine_size',
        'batteryRange'    => 'battery_range',
        'maxSpeed'        => 'max_speed',
        'odometer'        => 'odometer',
        'batteryHealth'   => 'battery_health',
        'lastMaintenance' => 'last_maintenance',
        'description'     => 'description',
        'bufferEndsAt'    => 'buffer_ends_at',
        'maintenanceLog'  => 'maintenance_log',
    ];

    $sets   = [];
    $values = [];

    foreach ($allowed as $camel => $snake) {
        if (array_key_exists($camel, $b)) {
            $sets[]   = "$snake = ?";
            $values[] = $camel === 'maintenanceLog'
                ? json_encode($b[$camel])
                : $b[$camel];
        }
    }

    if (empty($sets)) json_error('No fields to update');

    $values[] = $id;
    $stmt = $db->prepare('UPDATE vehicles SET ' . implode(', ', $sets) . ' WHERE id = ?');
    $stmt->execute($values);

    if ($stmt->rowCount() === 0) {
        // Check if vehicle exists at all
        $check = $db->prepare('SELECT id FROM vehicles WHERE id = ?');
        $check->execute([$id]);
        if (!$check->fetch()) json_error('Vehicle not found', 404);
    }

    $stmt = $db->prepare('SELECT * FROM vehicles WHERE id = ?');
    $stmt->execute([$id]);
    json_response(vehicle_to_api($stmt->fetch()));
}

// ── DELETE /vehicles/{id} ─────────────────────────────────────────────────────
if ($method === 'DELETE' && $id !== null) {
    require_admin();

    // Block delete if vehicle has active/upcoming bookings
    $stmt = $db->prepare(
        "SELECT id FROM bookings WHERE vehicle_id = ? AND status IN ('upcoming','active') LIMIT 1"
    );
    $stmt->execute([$id]);
    if ($stmt->fetch()) {
        json_error('Cannot delete: vehicle has active or upcoming bookings', 409);
    }

    $stmt = $db->prepare('DELETE FROM vehicles WHERE id = ?');
    $stmt->execute([$id]);

    if ($stmt->rowCount() === 0) json_error('Vehicle not found', 404);
    json_response(['ok' => true]);
}

json_error('Method not allowed', 405);
