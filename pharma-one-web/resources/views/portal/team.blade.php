@extends('layouts.portal')
@section('content')
<div class="page-title"><div><h1>My partner network</h1><p>Partners assigned to your distributor account.</p></div><a class="button primary" href="/referrals">Invite a partner</a></div>
<section class="panel"><div class="table-scroll"><table><thead><tr><th>Name</th><th>Contact</th><th>Approval</th></tr></thead><tbody>@forelse($partners as $partner)<tr><td>{{ $partner->name }}</td><td>{{ $partner->email }}<small>{{ $partner->phone }}</small></td><td><span class="pill {{ $partner->approval }}">{{ $partner->approval }}</span></td></tr>@empty<tr><td colspan="3">Share your referral link to invite partners.</td></tr>@endforelse</tbody></table></div><x-pager :rows="$partners"/></section>
@endsection
