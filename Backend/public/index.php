<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Credentials: true');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/../api/config/db.php';

$resource = $_GET['resource'] ?? null;
$id = $_GET['id'] ?? null;

if ($resource === 'vehicles') {
    if ($id) {
        $stmt = $pdo->prepare('SELECT * FROM vehicles WHERE id = :id');
        $stmt->execute(['id' => $id]);
        $vehicle = $stmt->fetch();
        echo json_encode($vehicle ?: []);
    } else {
        $stmt = $pdo->query('SELECT * FROM vehicles ORDER BY id');
        $vehicles = $stmt->fetchAll();
        echo json_encode($vehicles);
    }
    exit;
}

echo json_encode(['message' => 'API is running']);
