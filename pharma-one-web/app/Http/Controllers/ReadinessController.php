<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\DB;

class ReadinessController extends Controller
{
    public function __invoke()
    {
        try {
            DB::table('migrations')->limit(1)->value('id');

            return response()->json(['status' => 'ok'])->header('Cache-Control', 'no-store');
        } catch (\Throwable $exception) {
            return response()->json(['status' => 'unavailable'], 503)->header('Cache-Control', 'no-store');
        }
    }
}
