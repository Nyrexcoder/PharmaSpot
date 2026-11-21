<?php

namespace App\Services;

use App\Models\Order;
use Carbon\CarbonImmutable;
use Illuminate\Support\Str;
use Symfony\Component\Process\Process;

class LicenceSigner
{
    public function issue(Order $order, ?\DateTimeInterface $currentExpiry, bool $lifetime): array
    {
        $now = CarbonImmutable::now();
        $base = $currentExpiry && $currentExpiry > $now ? CarbonImmutable::instance($currentExpiry) : $now;
        $expiry = $lifetime || $order->years === null ? null : $base->addYearsNoOverflow((int) $order->years);
        $id = (string) Str::uuid();
        $term = $expiry ? $order->years.'y' : 'lifetime';
        $payload = ['product' => 'pharmaspot-india', 'id' => $id, 'device' => $order->machine_id,
            'customer' => $order->store_name, 'term' => $term, 'issuedAt' => $now->getTimestampMs(),
            'notBefore' => $now->getTimestampMs(), 'expiresAt' => $expiry?->getTimestampMs()];
        $process = new Process([config('pharma.signing_node'), base_path('private-tools/sign-licence.cjs'), config('pharma.signing_key')]);
        $process->setInput(json_encode($payload, JSON_THROW_ON_ERROR))->setTimeout(15)->mustRun();
        $key = trim($process->getOutput());
        if (! str_starts_with($key, 'PSI1.') || strlen($key) > 4096) {
            throw new \RuntimeException('Licence signing failed.');
        }

        return compact('id', 'key', 'term', 'expiry');
    }
}
