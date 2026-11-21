@extends('layouts.public')
@section('title','Sign in · Pharma One')
@section('content')
<section class="auth-area auth-with-photo auth-login"><div class="auth-scene"><span class="eyebrow">YOUR DAILY PHARMACY WORKSPACE</span><h2>Back to the counter.<br>Everything in place.</h2><p>Your licences, store details and next steps, together.</p></div><div class="auth-card"><span class="eyebrow">YOUR PHARMA ONE ACCOUNT</span><h1>Welcome back.</h1><p>Manage licences, customers and your next step.</p><form method="post" action="/login">@csrf
<x-field label="Email address" name="email" type="email" required autocomplete="email"/>
<x-field label="Password" name="password" type="password" required autocomplete="current-password"/>
<div class="login-options"><label class="check-label"><input type="checkbox" name="remember" value="1">Keep me signed in</label><a class="text-link" href="{{ route('password.request') }}">Forgot password?</a></div><button class="button primary" type="submit">Sign in <x-icon name="arrow"/></button></form><div class="auth-foot">New here? <a class="text-link" href="/register">Create your account</a></div></div></section>
@endsection
