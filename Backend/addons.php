<?php
// =============================================================================
// routes/addons.php
//   GET /addons        — list all
//   POST /addons       — create (admin only)
//   PUT /addons/{id}   — update (admin only)
// =============================================================================

$db = get_db();

// ── GET /addons ───────────────────────────────────────────────────────────────
if ($method === 'GET' && $id === null) {
    $rows = $db->query('SELECT * FROM addons ORDER BY id ASC')->fetchAll();
    json_response(array_map('addon_to_api', $rows));
}

// ── POST /addons ──────────────────────────────────────────────────────────────
if ($method === 'POST' && $id === null) {
    require_admin();
    $b = get_body();

    $addonName = trim((string) ($b['name'] ?? ''));
    $description = trim((string) ($b['description'] ?? ''));
    $icon = trim((string) ($b['icon'] ?? 'package'));
    $pricePerDay = $b['pricePerDay'] ?? null;
    $pricePerHour = $b['pricePerHour'] ?? null;
    $totalStock = $b['totalStock'] ?? null;
    $addonId = trim((string) ($b['id'] ?? ''));

    if ($addonName === '') json_error('Name is required');
    if ($description === '') json_error('Description is required');
    if (!is_numeric($pricePerDay) || (float) $pricePerDay < 0) json_error('pricePerDay must be a non-negative number');
    if (!is_numeric($pricePerHour) || (float) $pricePerHour < 0) json_error('pricePerHour must be a non-negative number');
    if (!is_numeric($totalStock) || (int) $totalStock < 0) json_error('totalStock must be a non-negative integer');

    if ($addonId === '') {
        $row = $db->query("SELECT id FROM addons ORDER BY id DESC LIMIT 1")->fetchColumn();
        $next = $row ? ((int) substr((string) $row, 1) + 1) : 1;
        $addonId = sprintf('A%03d', $next);
    } else {
        $addonId = strtoupper($addonId);
        $check = $db->prepare('SELECT id FROM addons WHERE id = ?');
        $check->execute([$addonId]);
        if ($check->fetch()) json_error('Addon already exists', 409);
    }

    $stmt = $db->prepare(
        'INSERT INTO addons (id, name, description, icon, price_per_day, price_per_hour, total_stock, rented)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0)'
    );
    $stmt->execute([
        $addonId,
        $addonName,
        $description,
        $icon !== '' ? $icon : 'package',
        $pricePerDay,
        $pricePerHour,
        (int) $totalStock,
    ]);

    $stmt = $db->prepare('SELECT * FROM addons WHERE id = ?');
    $stmt->execute([$addonId]);
    json_response(addon_to_api($stmt->fetch()), 201);
}

// ── PUT /addons/{id} ──────────────────────────────────────────────────────────
if ($method === 'PUT' && $id !== null) {
    require_admin();
    $b = get_body();

    $allowed = [
        'name'         => 'name',
        'description'  => 'description',
        'icon'         => 'icon',
        'pricePerDay'  => 'price_per_day',
        'pricePerHour' => 'price_per_hour',
        'totalStock'   => 'total_stock',
        'rented'       => 'rented',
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
    $stmt = $db->prepare('UPDATE addons SET ' . implode(', ', $sets) . ' WHERE id = ?');
    $stmt->execute($values);

    if ($stmt->rowCount() === 0) {
        $check = $db->prepare('SELECT id FROM addons WHERE id = ?');
        $check->execute([$id]);
        if (!$check->fetch()) json_error('Addon not found', 404);
    }

    $stmt = $db->prepare('SELECT * FROM addons WHERE id = ?');
    $stmt->execute([$id]);
    json_response(addon_to_api($stmt->fetch()));
}

json_error('Method not allowed', 405);
