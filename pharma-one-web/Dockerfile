# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS node-runtime
FROM composer:2 AS composer-runtime

FROM php:8.4-fpm-bookworm AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl unzip git libstdc++6 libicu-dev libonig-dev libzip-dev libfcgi-bin \
    && docker-php-ext-install -j"$(nproc)" pdo_mysql bcmath intl mbstring zip pcntl opcache \
    && rm -rf /var/lib/apt/lists/*
COPY --from=node-runtime /usr/local/bin/node /usr/local/bin/node
COPY --from=composer-runtime /usr/bin/composer /usr/local/bin/composer
WORKDIR /var/www/html
COPY composer.json composer.lock ./
RUN composer install --no-dev --prefer-dist --no-interaction --no-progress --no-scripts --no-autoloader
COPY . .
RUN mkdir -p storage/app/private storage/app/public storage/framework/cache/data \
    storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    /var/lib/pharma/private /var/lib/pharma/downloads \
    && composer dump-autoload --no-dev --classmap-authoritative --no-interaction --no-scripts \
    && php artisan package:discover --ansi \
    && chown -R www-data:www-data storage bootstrap/cache /var/lib/pharma \
    && chmod 700 /var/lib/pharma/private \
    && sed -i 's/\r$//' docker/entrypoint.sh \
    && chmod +x docker/entrypoint.sh
COPY docker/php.ini /usr/local/etc/php/conf.d/99-pharma.ini
COPY docker/php-fpm.conf /usr/local/etc/php-fpm.d/zz-pharma.conf
ENV APP_ENV=production APP_DEBUG=false LOG_CHANNEL=stderr
USER www-data
ENTRYPOINT ["/var/www/html/docker/entrypoint.sh"]
CMD ["app"]

FROM nginx:1.28-alpine AS web
COPY docker/nginx.conf /etc/nginx/nginx.conf
COPY public /var/www/html/public
USER nginx
EXPOSE 8080
ENTRYPOINT ["nginx", "-g", "daemon off;"]
