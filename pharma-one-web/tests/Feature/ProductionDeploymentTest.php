<?php

namespace Tests\Feature;

use App\Models\Plan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductionDeploymentTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        \Symfony\Component\HttpFoundation\Request::setTrustedHosts([]);
        parent::tearDown();
    }

    public function test_initialization_creates_the_offered_plan_once_and_preserves_admin_edits(): void
    {
        $this->artisan('pharma:initialize')->assertExitCode(0);
        $plan = Plan::sole();
        $this->assertSame(5, (int) $plan->years);
        $this->assertSame(850000, (int) $plan->price_paise);
        $plan->update(['price_paise' => 875000, 'published' => false]);
        $this->artisan('pharma:initialize')->assertExitCode(0);
        $this->assertDatabaseCount('plans', 1);
        $this->assertSame(875000, (int) $plan->fresh()->price_paise);
        $this->assertFalse((bool) $plan->fresh()->published);
    }

    public function test_readiness_checks_the_migrated_database(): void
    {
        $this->get('/ready')->assertOk()->assertExactJson(['status' => 'ok']);
    }

    public function test_first_owner_bootstrap_never_overwrites_an_existing_admin_password(): void
    {
        config(['pharma.owner' => ['email' => 'owner@example.test', 'name' => 'Owner', 'phone' => '9999999901', 'password' => 'First-password-123!']]);
        $this->artisan('pharma:initialize')->assertExitCode(0);
        $owner = \App\Models\User::sole();
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('First-password-123!', $owner->password));
        $this->assertTrue($owner->verified());
        config(['pharma.owner.password' => 'Other-password-123!']);
        $this->artisan('pharma:initialize')->assertExitCode(0);
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('First-password-123!', $owner->fresh()->password));
        $this->assertDatabaseCount('users', 1);
    }

    public function test_production_requests_reject_unconfigured_hostnames(): void
    {
        $this->app['env'] = 'production';
        config(['app.url' => 'https://portal.example.test']);
        $this->withHeaders(['Host' => 'attacker.example.test'])->get('https://attacker.example.test/ready')->assertStatus(400);
        $this->withHeaders(['Host' => 'portal.example.test'])->get('https://portal.example.test/ready')->assertOk();
    }
}
