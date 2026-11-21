<?php

namespace App\Services;

use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

class Platform
{
    public function get(string $key, mixed $default = null): mixed
    {
        $stored = DB::table('platform_settings')->where('key', $key)->value('value');

        return $stored === null ? $default : json_decode(Crypt::decryptString($stored), true);
    }

    public function put(string $key, mixed $value): void
    {
        DB::table('platform_settings')->updateOrInsert(['key' => $key], [
            'value' => Crypt::encryptString(json_encode($value, JSON_THROW_ON_ERROR)),
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    public function gateway(string $name): array
    {
        return $this->get('gateway.'.$name, ['enabled' => false, 'mode' => 'test', 'key_id' => '', 'secret' => '', 'webhook_secret' => '']);
    }

    public function audit(string $action, string $subject = '', array $details = []): void
    {
        DB::table('audit_logs')->insert([
            'user_id' => auth()->id(), 'action' => $action, 'subject' => $subject,
            'details' => json_encode($details), 'created_at' => now(), 'updated_at' => now(),
        ]);
    }
}
