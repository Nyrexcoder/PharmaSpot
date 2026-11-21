@php($supportPhone=preg_replace('/\D/','',app(App\Services\Platform::class)->get('support_phone','9006580097')))
@php($supportEmail=app(App\Services\Platform::class)->get('support_email','nyrexdeveloper@gmail.com'))
<nav class="contact-rail" aria-label="Contact Pharma One">
<a class="contact-whatsapp" href="https://wa.me/91{{ $supportPhone }}" target="_blank" rel="noopener" title="Chat with Pharma One on WhatsApp" aria-label="Contact support on WhatsApp"><x-icon name="whatsapp"/><span>WhatsApp</span></a>
<a class="contact-call" href="tel:+91{{ $supportPhone }}" title="Call Pharma One support" aria-label="Call Pharma One support"><x-icon name="phone"/><span>Call us</span></a>
<a class="contact-email" href="mailto:{{ $supportEmail }}" title="Email Pharma One support" aria-label="Email Pharma One support"><x-icon name="mail"/><span>Email us</span></a>
</nav>
