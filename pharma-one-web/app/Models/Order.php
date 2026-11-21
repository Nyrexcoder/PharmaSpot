<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Order extends Model
{
    protected $attributes = ['status' => 'pending'];

    public $incrementing = false;

    protected $keyType = 'string';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['paid_at' => 'datetime', 'checkout_session' => 'encrypted', 'gateway_config' => 'encrypted:array'];
    }
}
