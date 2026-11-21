@extends('layouts.public')
@section('title','Create account · Pharma One')
@section('content')
<section class="auth-area auth-with-photo auth-register"><div class="auth-scene"><span class="eyebrow">A NEW START FOR YOUR STORE</span><h2>Build your business.<br>Keep your day simple.</h2><p>Start as a store owner, sales partner or distributor.</p></div><div class="auth-card"><span class="eyebrow">LET'S GET YOU STARTED</span><h1>One account.<br>Your next chapter.</h1><p>Verify your email and mobile to buy licences or join our seller network.</p><form method="post" action="/register">@csrf
<x-field label="Full name" name="name" required maxlength="120" autocomplete="name"/>
<x-field label="Email address" name="email" type="email" required autocomplete="email"/>
<x-field label="Mobile number" name="phone" type="tel" required pattern="[6-9][0-9]{9}" maxlength="10" autocomplete="tel"/>
<div class="field"><label for="role">I am joining as</label><select name="role" id="role">@foreach(['customer'=>'Medical store owner','partner'=>'Sales partner','distributor'=>'Distributor'] as $key=>$label)<option value="{{ $key }}" @selected(old('role',request('role','customer'))===$key)>{{ $label }}</option>@endforeach</select></div>
<x-field label="Password (at least 12 characters)" name="password" type="password" required minlength="12" maxlength="128" autocomplete="new-password"/>
<x-field label="Confirm password" name="password_confirmation" type="password" required autocomplete="new-password"/>
<x-field label="Referral code (optional)" name="referral" :value="request('ref')" maxlength="16"/>
<p class="secret-note">By registering, you agree to our <a href="/legal/terms">terms</a> and <a href="/legal/privacy">privacy policy</a>.</p><button class="button primary" type="submit">Create account <x-icon name="arrow"/></button></form><div class="auth-foot">Already registered? <a class="text-link" href="/login">Sign in</a></div></div></section>
@endsection
