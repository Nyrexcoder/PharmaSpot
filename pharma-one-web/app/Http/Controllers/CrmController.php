<?php

namespace App\Http\Controllers;

use App\Models\Lead;
use App\Models\LeadActivity;
use App\Models\User;
use App\Services\Platform;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CrmController extends Controller
{
    private const STATUSES = ['new', 'contacted', 'demo', 'negotiation', 'won', 'lost'];

    public function index(Request $request)
    {
        $query = Lead::with('assignee')->when($request->user()->role !== 'admin', fn ($q) => $q->where('assigned_to', $request->user()->id));
        $stats = ['total' => $query->clone()->count(), 'due' => $query->clone()->whereNotIn('status', ['won', 'lost'])->where('next_at', '<=', now())->count(),
            'won' => $query->clone()->where('status', 'won')->count()];
        if ($request->filled('q')) {
            $query->where(fn ($q) => $q->where('store_name', 'like', '%'.$request->q.'%')->orWhere('phone', 'like', '%'.$request->q.'%')->orWhere('name', 'like', '%'.$request->q.'%'));
        }
        if (in_array($request->query('status'), self::STATUSES)) {
            $query->where('status', $request->query('status'));
        }
        if ($request->boolean('due')) {
            $query->whereNotIn('status', ['won', 'lost'])->where('next_at', '<=', now());
        }

        return view('crm.index', ['leads' => $query->orderByRaw('next_at IS NULL')->orderBy('next_at')->paginate(20)->withQueryString(),
            'staff' => User::whereIn('role', ['crm', 'admin'])->where('enabled', true)->get(), 'statuses' => self::STATUSES, 'stats' => $stats]);
    }

    public function store(Request $request, Platform $platform)
    {
        $input = $request->validate(['store_name' => 'required|string|max:160', 'name' => 'required|string|max:120',
            'phone' => ['required', 'regex:/^[6-9][0-9]{9}$/', 'unique:leads'], 'email' => 'nullable|email|max:190',
            'source' => 'nullable|string|max:120', 'assigned_to' => 'nullable|integer', 'next_at' => 'nullable|date', 'notes' => 'nullable|string|max:3000']);
        $assignee = $request->user()->id;
        if ($request->user()->role === 'admin' && ! empty($input['assigned_to'])) {
            $assignee = User::whereKey($input['assigned_to'])->whereIn('role', ['crm', 'admin'])->where('enabled', true)->firstOrFail()->id;
        }
        $lead = Lead::create([...$input, 'assigned_to' => $assignee, 'created_by' => $request->user()->id]);
        $platform->audit('crm.lead_created', (string) $lead->id);

        return redirect()->route('crm.show', $lead)->with('status', 'Lead added.');
    }

    private function authorizeLead(Request $request, Lead $lead): void
    {
        abort_unless($request->user()->role === 'admin' || $lead->assigned_to === $request->user()->id, 403);
    }

    public function show(Request $request, Lead $lead)
    {
        $this->authorizeLead($request, $lead);

        return view('crm.show', ['lead' => $lead->load('assignee'), 'activities' => $lead->activities()->with('author')->latest()->paginate(20),
            'staff' => User::whereIn('role', ['crm', 'admin'])->where('enabled', true)->get(), 'statuses' => self::STATUSES]);
    }

    public function update(Request $request, Lead $lead, Platform $platform)
    {
        $this->authorizeLead($request, $lead);
        $input = $request->validate(['status' => ['required', Rule::in(self::STATUSES)], 'note' => 'required|string|max:3000',
            'next_at' => 'nullable|date', 'assigned_to' => 'nullable|integer',
            'store_name' => 'sometimes|required|string|max:160', 'name' => 'sometimes|required|string|max:120',
            'phone' => ['sometimes', 'required', 'regex:/^[6-9][0-9]{9}$/', Rule::unique('leads')->ignore($lead->id)],
            'email' => 'sometimes|nullable|email|max:190', 'source' => 'sometimes|nullable|string|max:120']);
        DB::transaction(function () use ($request, $lead, $input, $platform) {
            $locked = Lead::whereKey($lead->id)->lockForUpdate()->firstOrFail();
            $this->authorizeLead($request, $locked);
            $assignee = $locked->assigned_to;
            if ($request->user()->role === 'admin' && ! empty($input['assigned_to'])) {
                $assignee = User::whereKey($input['assigned_to'])->whereIn('role', ['crm', 'admin'])->where('enabled', true)->firstOrFail()->id;
            }
            $contact = array_intersect_key($input, array_flip(['store_name', 'name', 'phone', 'email', 'source']));
            $locked->update([...$contact, 'status' => $input['status'], 'next_at' => $input['next_at'] ?? null, 'assigned_to' => $assignee]);
            LeadActivity::create(['lead_id' => $locked->id, 'user_id' => $request->user()->id, 'note' => $input['note'], 'status' => $input['status'], 'next_at' => $input['next_at'] ?? null]);
            $platform->audit('crm.followup_saved', (string) $locked->id, ['status' => $input['status'], 'assigned_to' => $assignee]);
        });

        return $request->user()->role === 'admin' || $lead->fresh()->assigned_to === $request->user()->id
            ? back()->with('status', 'Follow-up saved.') : redirect()->route('crm.index');
    }
}
