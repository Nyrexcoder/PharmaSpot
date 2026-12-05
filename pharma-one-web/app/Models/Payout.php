<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Payout extends Model
{
    public function user()
    {
        return $this->belongsTo(User::class);
    }

    protected $attributes = ['status' => 'requested'];

    public $incrementing = false;

    protected $keyType = 'string';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['bank_snapshot' => 'encrypted:array'];
    }
}
