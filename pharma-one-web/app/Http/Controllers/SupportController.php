<?php

namespace App\Http\Controllers;

use App\Models\SupportMessage;
use App\Models\SupportTicket;
use App\Models\User;
use App\Services\Platform;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SupportController extends Controller
{
    public function index(Request $request)
    {
        $role = $request->user()->role;
        $query = SupportTicket::with(['customer', 'assignee'])
            ->when($role === 'crm', fn ($q) => $q->where('assigned_to', $request->user()->id))
            ->when(! in_array($role, ['crm', 'admin']), fn ($q) => $q->where('user_id', $request->user()->id));
        if (in_array($request->query('status'), ['open', 'in_progress', 'resolved', 'closed'])) {
            $query->where('status', $request->query('status'));
        }
        if ($request->filled('q')) {
            $query->where(fn ($q) => $q->where('subject', 'like', '%'.$request->q.'%')->orWhere('id', $request->q));
        }

        return view('support.index', ['tickets' => $query->latest('updated_at')->paginate(20)->withQueryString(),
            'staff' => User::whereIn('role', ['admin', 'crm'])->where('enabled', true)->get(),
            'customers' => in_array($role, ['admin', 'crm']) ? User::where('enabled', true)->whereIn('role', ['customer', 'partner', 'distributor'])->get() : collect()]);
    }

    public function store(Request $request, Platform $platform)
    {
        $data = $request->validate(['subject' => 'required|string|max:190', 'body' => 'required|string|max:5000',
            'priority' => ['required', Rule::in(['normal', 'high', 'urgent'])], 'user_id' => 'nullable|integer', 'assigned_to' => 'nullable|integer']);
        $staff = in_array($request->user()->role, ['admin', 'crm']);
        $owner = $staff && ! empty($data['user_id'])
            ? User::whereKey($data['user_id'])->where('enabled', true)->whereIn('role', ['customer', 'partner', 'distributor'])->firstOrFail()->id : $request->user()->id;
        $assignee = $request->user()->role === 'crm' ? $request->user()->id : null;
        if ($request->user()->role === 'admin' && ! empty($data['assigned_to'])) {
            $assignee = User::whereKey($data['assigned_to'])->whereIn('role', ['admin', 'crm'])->where('enabled', true)->firstOrFail()->id;
        }
        $ticket = DB::transaction(function () use ($request, $data, $owner, $assignee, $platform) {
            $ticket = SupportTicket::create(['user_id' => $owner, 'created_by' => $request->user()->id, 'assigned_to' => $assignee,
                'subject' => $data['subject'], 'priority' => $data['priority']]);
            SupportMessage::create(['support_ticket_id' => $ticket->id, 'user_id' => $request->user()->id, 'body' => $data['body']]);
            $platform->audit('support.created', (string) $ticket->id);

            return $ticket;
        });

        return redirect()->route('support.show', $ticket)->with('status', 'Support ticket created.');
    }

    private function authorizeTicket(Request $request, SupportTicket $ticket): void
    {
        $user = $request->user();
        abort_unless($user->role === 'admin' || ($user->role === 'crm' ? $ticket->assigned_to === $user->id : $ticket->user_id === $user->id), 403);
    }

    public function show(Request $request, SupportTicket $ticket)
    {
        $this->authorizeTicket($request, $ticket);

        return view('support.show', ['ticket' => $ticket->load(['customer', 'assignee']),
            'messages' => $ticket->messages()->with('author')->orderBy('id')->paginate(25),
            'staff' => User::whereIn('role', ['crm', 'admin'])->where('enabled', true)->get()]);
    }

    public function update(Request $request, SupportTicket $ticket, Platform $platform)
    {
        $this->authorizeTicket($request, $ticket);
        $staff = in_array($request->user()->role, ['crm', 'admin']);
        $data = $request->validate(['body' => 'required|string|max:5000', 'status' => ['nullable', Rule::in(['open', 'in_progress', 'resolved', 'closed'])],
            'assigned_to' => 'nullable|integer']);
        DB::transaction(function () use ($request, $ticket, $platform, $data, $staff) {
            $locked = SupportTicket::whereKey($ticket->id)->lockForUpdate()->firstOrFail();
            $this->authorizeTicket($request, $locked);
            $assignee = $locked->assigned_to;
            if ($request->user()->role === 'admin' && ! empty($data['assigned_to'])) {
                $assignee = User::whereKey($data['assigned_to'])->whereIn('role', ['crm', 'admin'])->where('enabled', true)->firstOrFail()->id;
            }
            $locked->update(['status' => $staff ? ($data['status'] ?? $locked->status) : 'open', 'assigned_to' => $assignee]);
            $locked->touch();
            SupportMessage::create(['support_ticket_id' => $locked->id, 'user_id' => $request->user()->id, 'body' => $data['body']]);
            $platform->audit('support.updated', (string) $locked->id, ['status' => $locked->status, 'assigned_to' => $assignee]);
        });

        return back()->with('status', 'Reply and ticket status saved.');
    }
}
