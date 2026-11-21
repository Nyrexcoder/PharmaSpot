@extends('layouts.portal')
@section('content')
<div class="page-title"><div><h1>Orders & licences</h1><p>Track payments and copy a verified activation key.</p></div><a class="button primary" href="/checkout"><x-icon name="plus"/> New licence / renewal</a></div>
<section class="panel"><form class="toolbar" method="get"><input name="q" value="{{ request('q') }}" placeholder="Store name or Machine ID" aria-label="Search orders"><button type="submit"><x-icon name="search"/> Search</button></form>@include('partials.orders-table')<x-pager :rows="$orders"/></section>
@endsection
