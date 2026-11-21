@props(['title'=>'Pharma One','text','url','label'=>'Share'])
<button type="button" class="share-button small" data-share-title="{{ $title }}" data-share-text="{{ $text }}" data-share-url="{{ $url }}" title="Share through WhatsApp, email or copy link"><x-icon name="share"/>{{ $label }}</button>
