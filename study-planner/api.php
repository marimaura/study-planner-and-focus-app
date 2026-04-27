<?php

define('DB_HOST', 'localhost');
define('DB_NAME', 'study_planner');   // ← ИМЯ ТВОЕЙ БД
define('DB_USER', 'root');            // ← ПОЛЬЗОВАТЕЛЬ MySQL
define('DB_PASS', '');                // ← ПАРОЛЬ MySQL (в XAMPP обычно пустой)
define('DB_CHARSET', 'utf8mb4');

/* --- Разрешаем CORS (нужно для локальной разработки) --- */
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

/* --- Обрабатываем preflight OPTIONS --- */
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

/* =============================================
   ПОДКЛЮЧЕНИЕ К MySQL
   ============================================= */
try {
    // PDO — безопасный способ работы с базой данных
    $pdo = new PDO(
        "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=" . DB_CHARSET,
        DB_USER,
        DB_PASS,
        [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]
    );
} catch (PDOException $e) {
    // Если нет подключения — вернуть ошибку
    http_response_code(500);
    echo json_encode(['error' => 'DB connection failed: ' . $e->getMessage()]);
    exit;
}

/* =============================================
   ОПРЕДЕЛЯЕМ ТИП ЗАПРОСА
   ============================================= */
$method = $_SERVER['REQUEST_METHOD'];

// Тело запроса (для POST / PUT / DELETE)
$body = json_decode(file_get_contents('php://input'), true);

/* =============================================
   GET — получить все задачи
   ============================================= */
if ($method === 'GET') {
    $stmt = $pdo->query("SELECT id, text, is_done, created_at FROM tasks ORDER BY created_at DESC");
    $tasks = $stmt->fetchAll();

    // Приводим is_done к числу
    foreach ($tasks as &$task) {
        $task['is_done'] = (int)$task['is_done'];
    }

    echo json_encode($tasks);
    exit;
}

/* =============================================
   POST — добавить задачу
   ============================================= */
if ($method === 'POST') {
    // Проверяем что текст передан
    if (empty($body['text'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Task text is required']);
        exit;
    }

    $text = trim($body['text']);

    // Prepared statement — защита от SQL инъекций
    $stmt = $pdo->prepare("INSERT INTO tasks (text, is_done) VALUES (:text, 0)");
    $stmt->execute([':text' => $text]);

    // Возвращаем новую задачу
    $newId = $pdo->lastInsertId();
    echo json_encode([
        'id'         => (int)$newId,
        'text'       => $text,
        'is_done'    => 0,
        'created_at' => date('Y-m-d H:i:s')
    ]);
    exit;
}

/* =============================================
   PUT — изменить статус задачи (выполнена / нет)
   ============================================= */
if ($method === 'PUT') {
    if (empty($body['id'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Task ID is required']);
        exit;
    }

    $id     = (int)$body['id'];
    $isDone = isset($body['is_done']) ? (int)$body['is_done'] : 0;

    $stmt = $pdo->prepare("UPDATE tasks SET is_done = :is_done WHERE id = :id");
    $stmt->execute([':is_done' => $isDone, ':id' => $id]);

    echo json_encode(['success' => true, 'id' => $id, 'is_done' => $isDone]);
    exit;
}

/* =============================================
   DELETE — удалить задачу
   ============================================= */
if ($method === 'DELETE') {
    if (empty($body['id'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Task ID is required']);
        exit;
    }

    $id = (int)$body['id'];

    $stmt = $pdo->prepare("DELETE FROM tasks WHERE id = :id");
    $stmt->execute([':id' => $id]);

    echo json_encode(['success' => true, 'deleted_id' => $id]);
    exit;
}

/* --- Метод не поддерживается --- */
http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);