@extends('layouts.public')
@section('content')
<section class="auth-area"><div class="auth-card"><span class="eyebrow">SECURE YOUR ACCOUNT</span><h1>Two quick checks.</h1><p>Confirm both contact details to continue.</p>
@foreach(['email'=>auth()->user()->email,'phone'=>auth()->user()->phone] as $channel=>$value)
<section class="panel"><h3>{{ ucfirst($channel) }} verification</h3><p>{{ $value }}</p>
@if(auth()->user()->{$channel.'_verified_at'})<span class="pill approved">Verified</span>@else
<form method="post" action="{{ route('verify.send') }}">@csrf<input type="hidden" name="channel" value="{{ $channel }}"><button type="submit">Send {{ $channel }} OTP</button></form>
<form method="post" action="{{ route('verify.code') }}" class="inline-form">@csrf<input type="hidden" name="channel" value="{{ $channel }}"><x-field :label="ucfirst($channel).' code'" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required/><button type="submit">Verify</button></form>
@endif</section>@endforeach
<form method="post" action="/logout">@csrf<button type="submit">Sign out</button></form></div></section>
@endsection
