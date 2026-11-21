<?php

return [
    'signing_key' => env('PHARMA_SIGNING_KEY', base_path('../india/.seller-private/signing-private.pem')),
    'signing_node' => env('PHARMA_SIGNING_NODE', 'node'),
    'public_key' => env('PHARMA_PUBLIC_KEY', base_path('../india/licence-public.pem')),
    'download_path' => env('PHARMA_DOWNLOAD_PATH', base_path('../india/release/PharmaOne-Setup-2.7.1-x64.exe')),
    'desktop_version' => env('PHARMA_DESKTOP_VERSION', '2.7.1'),
    'trial_days' => 15,
    'owner' => [
        'email' => env('PHARMA_OWNER_EMAIL', ''),
        'name' => env('PHARMA_OWNER_NAME', 'Pharma One Admin'),
        'phone' => env('PHARMA_OWNER_PHONE', ''),
        'password' => env('PHARMA_OWNER_PASSWORD', ''),
    ],
];
