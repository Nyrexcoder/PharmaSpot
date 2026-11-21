<?php
$host = parse_url(getenv('APP_URL') ?: '', PHP_URL_HOST);
$command = ['cgi-fcgi', '-bind', '-connect', '127.0.0.1:9000'];
$env = ['SCRIPT_FILENAME' => '/var/www/html/public/index.php', 'SCRIPT_NAME' => '/index.php', 'REQUEST_METHOD' => 'GET',
    'REQUEST_URI' => '/ready', 'QUERY_STRING' => '', 'SERVER_PROTOCOL' => 'HTTP/1.1', 'HTTP_HOST' => $host,
    'SERVER_NAME' => $host, 'SERVER_PORT' => '443', 'REMOTE_ADDR' => '127.0.0.1', 'REMOTE_PORT' => '12345', 'HTTPS' => 'on', 'REDIRECT_STATUS' => '200'];
$process = proc_open($command, [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, null, $env);
if (! is_resource($process)) {
    exit(1);
}
fclose($pipes[0]);
$response = stream_get_contents($pipes[1]);
stream_get_contents($pipes[2]);
fclose($pipes[1]);
fclose($pipes[2]);
$exit = proc_close($process);
exit($exit === 0 && str_contains($response, '"status":"ok"') && ! preg_match('/Status: [45]/', $response) ? 0 : 1);
