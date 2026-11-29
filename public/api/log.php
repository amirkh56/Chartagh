<?php
declare(strict_types=1);
require_once __DIR__ . '/error-log.php';

header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    exit;
}
$host = strtolower(preg_replace('/:\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? '')));
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
$referer = (string) ($_SERVER['HTTP_REFERER'] ?? '');
$srcHost = $origin !== ''
    ? strtolower((string) parse_url($origin, PHP_URL_HOST))
    : ($referer !== '' ? strtolower((string) parse_url($referer, PHP_URL_HOST)) : '');
if ($host === '' || $srcHost === '' || $srcHost !== $host) {
    http_response_code(403);
    exit;
}
$length = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($length > 4096) {
    http_response_code(413);
    exit;
}
$data = json_decode((string) file_get_contents('php://input', false, null, 0, 4096), true);
$types = ['dom_ready', 'page_load', 'js_error', 'promise_rejection', 'resource_error'];
if (!is_array($data) || !in_array(($data['type'] ?? ''), $types, true)) {
    http_response_code(400);
    exit;
}

// Bound diagnostic traffic per visitor without storing the address itself.
$store = __DIR__ . '/_data';
if (!is_dir($store) && !@mkdir($store, 0750, true) && !is_dir($store)) {
    http_response_code(503);
    exit;
}
$ratePath = $store . '/log-rate.json';
$rate = @fopen($ratePath, 'c+');
if ($rate && flock($rate, LOCK_EX)) {
    $all = json_decode((string) stream_get_contents($rate), true) ?: [];
    $now = time();
    $key = hash('sha256', (string) ($_SERVER['REMOTE_ADDR'] ?? '') . '|chartagh-log');
    $hits = array_values(array_filter((array) ($all[$key] ?? []), static fn($t) => (int) $t > $now - 3600));
    if (count($hits) >= 120) {
        flock($rate, LOCK_UN);
        fclose($rate);
        http_response_code(429);
        exit;
    }
    $hits[] = $now;
    foreach ($all as $k => $times) {
        $filtered = array_values(array_filter((array) $times, static fn($t) => (int) $t > $now - 3600));
        if ($filtered) {
            $all[$k] = $filtered;
        } else {
            unset($all[$k]);
        }
    }
    $all[$key] = $hits;
    ftruncate($rate, 0);
    rewind($rate);
    fwrite($rate, json_encode($all));
    flock($rate, LOCK_UN);
    fclose($rate);
}

$clean = static function ($value, int $limit): string {
    $value = preg_replace('/[\r\n\x00-\x1F]+/', ' ', (string) $value) ?? '';
    return substr($value, 0, $limit);
};
ch_write_log([
    'type' => $data['type'],
    'message' => $clean($data['message'] ?? '', 1200),
    'source' => $clean($data['source'] ?? '', 500),
    'line' => max(0, min(10000000, (int) ($data['line'] ?? 0))),
    'column' => max(0, min(10000000, (int) ($data['column'] ?? 0))),
    'page' => '/' . ltrim(substr((string) ($data['path'] ?? '/'), 0, 300), '/'),
]);
http_response_code(204);
