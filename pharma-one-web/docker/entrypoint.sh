#!/bin/sh
set -eu
cd /var/www/html
mkdir -p storage/app/private storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache

if [ "${1:-app}" = "install-installer" ]; then
    exec php docker/install-installer.php
fi
php docker/runtime-check.php
php artisan config:cache --no-interaction

case "${1:-app}" in
    migrate)
        php artisan migrate --force --no-interaction
        php artisan pharma:initialize --no-interaction
        php artisan view:cache --no-interaction
        ;;
    app)
        php artisan route:cache --no-interaction
        exec php-fpm -F
        ;;
    scheduler) exec php artisan schedule:work --no-interaction ;;
    worker) exec php artisan queue:work --sleep=3 --tries=3 --timeout=60 --max-time=3600 --no-interaction ;;
    *) exec "$@" ;;
esac
