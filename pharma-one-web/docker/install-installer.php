<?php
$version = getenv('PHARMA_DESKTOP_VERSION') ?: '2.7.1';
if (! preg_match('/^\d+\.\d+\.\d+(?:[-.a-zA-Z0-9]+)?$/', $version)) {
    fwrite(STDERR, "Invalid desktop version.\n");
    exit(1);
}
$expected = getenv('PHARMA_INSTALLER_SHA256') ?: '';
if (! preg_match('/^[a-fA-F0-9]{64}$/', $expected)) {
    fwrite(STDERR, "Set PHARMA_INSTALLER_SHA256 to the installer checksum.\n");
    exit(1);
}
$dir = '/var/lib/pharma/downloads';
$temporary = tempnam($dir, '.upload-');
$output = fopen($temporary, 'wb');
stream_copy_to_stream(STDIN, $output);
fclose($output);
if (file_get_contents($temporary, false, null, 0, 2) !== 'MZ' || ! hash_equals(strtolower($expected), hash_file('sha256', $temporary))) {
    unlink($temporary);
    fwrite(STDERR, "Installer checksum or EXE header did not match.\n");
    exit(1);
}
chmod($temporary, 0644);
rename($temporary, $dir.'/PharmaOne-Setup-'.$version.'-x64.exe');
echo "Verified installer saved to the persistent download volume.\n";
