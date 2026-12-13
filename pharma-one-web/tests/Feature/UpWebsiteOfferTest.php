<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UpWebsiteOfferTest extends TestCase
{
    use RefreshDatabase;

    public function test_home_promotes_the_bundle_and_links_to_details(): void
    {
        $this->get('/')->assertOk()
            ->assertSee('UP medical stores: website + admin panel FREE')
            ->assertSee(route('offers.up-website'))
            ->assertSee('Domain & hosting: customer-paid', false);
    }

    public function test_detail_page_explains_costs_scope_and_reported_requirements(): void
    {
        $this->get('/offers/up-medical-store-website')->assertOk()
            ->assertSee('₹8,500')->assertSee('Website + admin panel free')
            ->assertSee('Domain registration and renewal.')
            ->assertSee('Hosting charges and hosting renewal.')
            ->assertSee('We have not verified a publicly accessible copy of the original order.')
            ->assertSee('local Drug Inspector')->assertSee('Automatic synchronisation')
            ->assertSee('customer prescriptions, patient data or private billing records.')
            ->assertSee('https://wa.me/919006580097', false);
    }
}
