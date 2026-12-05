@props(['user'])
@if($user)<strong>{{ $user->name }}</strong><small>{{ $user->email }}<br>{{ $user->phone }} · {{ ucfirst($user->role) }}<br>Account #{{ $user->id }} · {{ $user->enabled?'Enabled':'Disabled' }} · {{ ucfirst($user->approval) }}</small>@else<span>Account unavailable</span>@endif
