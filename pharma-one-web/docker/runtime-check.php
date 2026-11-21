<?php

// Runs before FPM/commands. Never print secret values or generate replacement keys.
function fail(string $message): never
{
    fwrite(STDERR, "Production configuration error: {$message}\n");
    exit(1);
}
if (getenv('APP_ENV') !== 'production' || filter_var(getenv('APP_DEBUG'), FILTER_VALIDATE_BOOL)) {
    fail('APP_ENV must be production and APP_DEBUG must be false.');
}
$url = parse_url(getenv('APP_URL') ?: '');
if (($url['scheme'] ?? '') !== 'https' || empty($url['host']) || isset($url['user']) || isset($url['query']) || isset($url['fragment'])) {
    fail('APP_URL must be your public HTTPS origin.');
}
$key = getenv('APP_KEY') ?: '';
if (! str_starts_with($key, 'base64:') || strlen(base64_decode(substr($key, 7), true) ?: '') !== 32) {
    fail('Provide a stable, valid APP_KEY.');
}
if (! getenv('DB_PASSWORD') || getenv('DB_USERNAME') === 'root') {
    fail('Use a non-root database account with a strong password.');
}
$privatePath = getenv('PHARMA_SIGNING_KEY') ?: '/var/lib/pharma/private/signing-private.pem';
$encoded = getenv('PHARMA_SIGNING_KEY_B64') ?: '';
if ($encoded !== '') {
    $pem = base64_decode($encoded, true);
    if ($pem === false || ! str_contains($pem, 'PRIVATE KEY')) {
        fail('PHARMA_SIGNING_KEY_B64 must contain the existing signing PEM encoded as base64.');
    }
    // Atomic replacement prevents partially-written keys during parallel startup.
    $temporary = tempnam(dirname($privatePath), '.key-');
    if ($temporary === false || file_put_contents($temporary, $pem, LOCK_EX) === false) {
        fail('The signing-key volume must be writable by the app user.');
    }
    chmod($temporary, 0600);
    if (! rename($temporary, $privatePath)) {
        fail('Could not save the signing key.');
    }
}
if (! is_readable($privatePath)) {
    fail('Mount the existing signing key or supply PHARMA_SIGNING_KEY_B64.');
}
$command = [(getenv('PHARMA_SIGNING_NODE') ?: 'node'), __DIR__.'/verify-signing-key.cjs', $privatePath, getenv('PHARMA_PUBLIC_KEY') ?: __DIR__.'/licence-public.pem'];
$process = proc_open($command, [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
if (! is_resource($process)) {
    fail('Node.js signing verification could not start.');
}
fclose($pipes[0]);
stream_get_contents($pipes[1]);
stream_get_contents($pipes[2]);
fclose($pipes[1]);
fclose($pipes[2]);
if (proc_close($process) !== 0) {
    fail('Signing key does not match the public key trusted by the desktop.');
}
