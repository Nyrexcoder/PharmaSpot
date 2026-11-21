<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Customer extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['trial_started_at' => 'datetime', 'trial_ends_at' => 'datetime'];
    }
}
