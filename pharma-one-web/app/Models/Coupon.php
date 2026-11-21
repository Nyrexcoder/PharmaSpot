<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    protected $attributes = ['uses' => 0, 'enabled' => true, 'max_uses' => 1];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'enabled' => 'boolean'];
    }
}
