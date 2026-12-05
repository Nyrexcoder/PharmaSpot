<?php

namespace App\Console\Commands;

use App\Models\Customer;
use App\Models\Followup;
use App\Models\Lead;
use App\Models\Licence;
use App\Models\Reminder;
use App\Models\User;
use Illuminate\Console\Command;

class BuildReminders extends Command
{
    protected $signature = 'pharma:reminders';

    protected $description = 'Create trial, licence expiry and follow-up reminders without duplicate notifications';

    private function record(array $owners, string $event, string $title, string $message): void
    {
        $admins = User::where('role', 'admin')->where('enabled', true)->pluck('id')->all();
        foreach (array_unique([...$admins, ...$owners]) as $id) {
            Reminder::firstOrCreate(['event_key' => $event.':'.$id], ['user_id' => $id, 'title' => $title, 'message' => $message]);
        }
    }

    public function handle(): int
    {
        Customer::whereNotNull('trial_ends_at')->where('trial_ends_at', '<=', now()->addDays(3))->chunkById(100, function ($customers) {
            foreach ($customers as $customer) {
                $paid = Licence::where('machine_id', $customer->machine_id)->where('status', 'active')->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))->exists();
                if ($paid) {
                    continue;
                }
                $expired = $customer->trial_ends_at->isPast();
                $parent = User::find($customer->owner_id)?->distributor_id;
                $this->record(array_filter([$customer->owner_id, $parent]), 'trial:'.$customer->id.':'.($expired ? 'ended' : 'ending'),
                    $expired ? 'Trial ended' : 'Trial ending soon', $customer->store_name.' · '.$customer->phone.' · '.$customer->trial_ends_at->format('d M Y'));
            }
        });
        $licences = Licence::where('status', 'active')->latest()->get()->unique('machine_id');
        foreach ($licences as $licence) {
            if (! $licence->expires_at || $licence->expires_at->gt(now()->addDays(30))) {
                continue;
            }
            $bucket = $licence->expires_at->isPast() ? 'expired' : ($licence->expires_at->lte(now()->addDays(7)) ? '7-days' : '30-days');
            $parent = User::find($licence->user_id)?->distributor_id;
            $this->record(array_filter([$licence->user_id, $parent]), 'licence:'.$licence->id.':'.$bucket,
                $bucket === 'expired' ? 'Licence expired' : 'Licence renewal due', $licence->customer.' · '.$licence->machine_id.' · '.$licence->expires_at->format('d M Y'));
        }
        Followup::whereNotNull('next_at')->where('next_at', '<=', now())->chunkById(100, function ($followups) {
            foreach ($followups as $item) {
                $customer = Customer::find($item->customer_id);
                $latest = Followup::where('customer_id', $item->customer_id)->latest('id')->value('id');
                if ($latest !== $item->id) {
                    continue;
                }
                $this->record([$item->user_id], 'followup:'.$item->id, 'Follow-up due', ($customer?->store_name ?? 'Customer').' · '.$item->note);
            }
        });
        Lead::whereNotIn('status', ['won', 'lost'])->whereNotNull('next_at')->where('next_at', '<=', now())->chunkById(100, function ($leads) {
            foreach ($leads as $lead) {
                $this->record(array_filter([$lead->assigned_to]), 'crm:'.$lead->id.':'.$lead->next_at->getTimestamp(), 'CRM follow-up due', $lead->store_name.' · '.$lead->phone);
            }
        });
        $this->info('Reminders refreshed.');

        return self::SUCCESS;
    }
}
