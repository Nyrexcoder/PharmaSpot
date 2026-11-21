@props(['name'=>'grid'])
@php
$paths=[
'grid'=>'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
'arrow'=>'M4 12h16m-6-6 6 6-6 6',
'download'=>'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
'windows'=>'M3 5l8-1v8H3V5Zm10-1 8-1v9h-8V4ZM3 14h8v8l-8-1v-7Zm10 0h8v9l-8-1v-8Z',
'eye'=>'M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Zm13 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
'share'=>'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm12 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM9 11l6-4M9 13l6 4',
'copy'=>'M9 9h12v12H9zM15 5V2H2v13h3',
'close'=>'m6 6 12 12M6 18 18 6',
'mail'=>'M3 5h18v14H3zM3 5l9 8 9-8',
'whatsapp'=>'M21 11.5a9 9 0 0 1-13.3 8L3 21l1.5-4.7A9 9 0 1 1 21 11.5ZM8 7l2 3-1 1c1 2 2 3 4 4l1-1 3 2c-1 4-9-1-10-5-1-2 0-3 1-4Z',
'check'=>'m5 12 4 4L19 6',
'cart'=>'M2 3h3l3 12h10l3-9H6M10 21h.01M18 21h.01',
'box'=>'m12 3 9 5v9l-9 5-9-5V8l9-5Zm0 9v10M3 8l9 4 9-4M7 5l9 5',
'users'=>'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm9-6a4 4 0 0 1 0 8m1 3a4 4 0 0 1 3 3v3',
'wallet'=>'M21 8H5a2 2 0 0 1 0-4h13v4M3 6v14h18V8m0 5h-6v4h6m-3-2h.01',
'key'=>'M15 12a5 5 0 1 0-3-3l-9 9v3h4v-3h3v-3z',
'bell'=>'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
'settings'=>'M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M10 15v6',
'shield'=>'m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6l9-4Zm-4 10 3 3 5-6',
'clock'=>'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-16v6l4 2',
'print'=>'M7 8V3h10v5M7 17H3V9h18v8h-4M7 14h10v7H7z',
'chart'=>'M3 3v18h18M8 16v-4M13 16V8M18 16V5',
'gift'=>'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8S5 8 5 5c0-4 7-1 7 3Zm0 0s7 0 7-3c0-4-7-1-7 3Z',
'plus'=>'M12 5v14M5 12h14',
'out'=>'M9 3H3v18h6M9 12h12m-5-5 5 5-5 5',
'search'=>'m21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
'phone'=>'m7 3 3 5-3 2c1 3 4 6 7 7l2-3 5 3c0 3-2 4-4 4C10 21 3 14 3 7c0-2 1-4 4-4Z',
];
@endphp
@if($name==='whatsapp')<img src="/images/whatsapp.svg" alt="" width="24" height="24" {{ $attributes->merge(['class'=>'icon brand-whatsapp','aria-hidden'=>'true']) }}>@else<svg {{ $attributes->merge(['class'=>'icon','viewBox'=>'0 0 24 24','fill'=>'none','stroke'=>'currentColor','stroke-width'=>'1.7','stroke-linecap'=>'round','stroke-linejoin'=>'round','aria-hidden'=>'true']) }}><path d="{{ $paths[$name]??$paths['grid'] }}"/></svg>@endif
