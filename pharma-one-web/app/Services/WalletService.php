<?php

namespace App\Services;

use App\Models\BankAccount;
use App\Models\Payout;
use App\Models\Wallet;
use App\Models\WalletEntry;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class WalletService
{
    public function locked(int $userId): Wallet
    {
        Wallet::firstOrCreate(['user_id' => $userId]);

        return Wallet::where('user_id', $userId)->lockForUpdate()->firstOrFail();
    }

    public function entry(int $userId, int $available, int $held, string $event, string $kind, string $description, ?string $orderId = null, ?string $payoutId = null): void
    {
        $wallet = $this->locked($userId);
        if (WalletEntry::where('event_key', $event)->exists()) {
            return;
        }
        $wallet->available_paise += $available;
        $wallet->held_paise += $held;
        if ($wallet->held_paise < 0) {
            throw new \LogicException('Invalid reserved wallet balance.');
        }
        $wallet->save();
        WalletEntry::create(['user_id' => $userId, 'amount_paise' => $available, 'held_delta' => $held,
            'event_key' => $event, 'kind' => $kind, 'description' => $description, 'order_id' => $orderId, 'payout_id' => $payoutId]);
    }

    public function request(int $userId, int $amount, string $requestId): Payout
    {
        return DB::transaction(function () use ($userId, $amount, $requestId) {
            $wallet = $this->locked($userId);
            $old = Payout::where('user_id', $userId)->where('idempotency_key', $requestId)->first();
            if ($old) {
                return $old;
            }
            if ($amount < 10000 || $amount > $wallet->available_paise) {
                throw ValidationException::withMessages(['amount' => 'Minimum payout is ₹100 and must fit your available balance.']);
            }
            $bank = BankAccount::where('user_id', $userId)->firstOrFail();
            $payout = Payout::create(['id' => (string) Str::uuid(), 'user_id' => $userId, 'amount_paise' => $amount,
                'bank_snapshot' => ['holder' => $bank->holder, 'account_number' => $bank->account_number, 'ifsc' => $bank->ifsc, 'bank' => $bank->bank],
                'idempotency_key' => $requestId]);
            $this->entry($userId, -$amount, $amount, 'reserve:'.$payout->id, 'payout_reserved', 'Payout requested', null, $payout->id);

            return $payout;
        });
    }

    public function decide(string $id, string $decision, string $reference, string $note, int $admin): void
    {
        DB::transaction(function () use ($id, $decision, $reference, $note, $admin) {
            $payout = Payout::whereKey($id)->lockForUpdate()->firstOrFail();
            if ($payout->status !== 'requested') {
                throw ValidationException::withMessages(['payout' => 'This payout was already processed.']);
            }
            $wallet = $this->locked($payout->user_id);
            if ($decision === 'paid' && $wallet->available_paise < 0) {
                throw ValidationException::withMessages(['payout' => 'Resolve the wallet refund deficit before paying this request.']);
            }
            $this->entry($payout->user_id, $decision === 'rejected' ? $payout->amount_paise : 0, -$payout->amount_paise,
                'payout:'.$payout->id, 'payout_'.$decision, $note, null, $payout->id);
            $payout->update(['status' => $decision, 'reference' => $decision === 'paid' ? $reference : null, 'admin_note' => $note, 'processed_by' => $admin]);
        });
    }
}
