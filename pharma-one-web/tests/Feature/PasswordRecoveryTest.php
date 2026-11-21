<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\Platform;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class PasswordRecoveryTest extends TestCase
{
    use RefreshDatabase;

    private function smtp(): void
    {
        app(Platform::class)->put('smtp', ['host' => 'smtp.example.test', 'port' => 587, 'username' => '', 'password' => '', 'scheme' => 'smtp', 'from' => 'support@example.test']);
    }

    public function test_recovery_sends_a_hashed_single_use_token_without_disclosing_accounts(): void
    {
        $this->smtp();
        Notification::fake();
        $user = User::factory()->create(['email' => 'owner@example.test']);
        $disabled = User::factory()->create(['enabled' => false]);
        $this->get('/login')->assertOk()->assertSee('Forgot password?');
        $this->get('/forgot-password')->assertOk();
        foreach (['OWNER@example.test', 'missing@example.test', $disabled->email] as $email) {
            $this->post('/forgot-password', ['email' => $email])->assertRedirect()->assertSessionHas('status', 'If an enabled account matches this email, you will receive a password reset link. Check your inbox and spam folder.');
        }
        Notification::assertSentTo($user, ResetPassword::class, function ($notification) use ($user) {
            $stored = DB::table('password_reset_tokens')->where('email', $user->email)->value('token');
            $this->assertNotSame($notification->token, $stored);
            $this->assertTrue(Hash::check($notification->token, $stored));
            $this->assertStringContainsString('/reset-password/'.$notification->token, $notification->toMail($user)->actionUrl);

            return true;
        });
        Notification::assertNotSentTo($disabled, ResetPassword::class);
        Notification::assertCount(1);
    }

    public function test_reset_requires_confirmation_revokes_sessions_and_rejects_token_reuse(): void
    {
        $user = User::factory()->create(['password' => Hash::make('Old-password-123!'), 'remember_token' => 'old-remember-token']);
        $token = Password::createToken($user);
        $this->get('/reset-password/'.$token.'?email='.urlencode($user->email))->assertOk()->assertSee('Confirm new password');
        $input = ['email' => $user->email, 'token' => $token, 'password' => 'New-password-123!', 'password_confirmation' => 'Wrong-password-123!'];
        $this->post('/reset-password', $input)->assertSessionHasErrors('password');
        $this->assertTrue(Hash::check('Old-password-123!', $user->fresh()->password));
        DB::table('sessions')->insert(['id' => 'password-recovery-test-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);
        config(['session.driver' => 'database']);
        $input['password_confirmation'] = $input['password'];
        $this->post('/reset-password', $input)->assertRedirect('/login')->assertSessionHas('status', 'Password updated. Sign in with your new password.');
        $this->assertTrue(Hash::check($input['password'], $user->fresh()->password));
        $this->assertNotSame('old-remember-token', $user->fresh()->remember_token);
        $this->assertDatabaseMissing('sessions', ['user_id' => $user->id]);
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email]);
        $this->post('/reset-password', $input)->assertSessionHasErrors('email');
        $this->assertGuest();
        $this->post('/login', ['email' => $user->email, 'password' => 'Old-password-123!'])->assertSessionHasErrors('email');
        $this->post('/login', ['email' => $user->email, 'password' => $input['password']])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
    }

    public function test_expired_invalid_and_disabled_account_links_cannot_change_passwords(): void
    {
        $user = User::factory()->create();
        $before = $user->password;
        $token = Password::createToken($user);
        $input = ['email' => $user->email, 'token' => 'invalid-token', 'password' => 'New-password-123!', 'password_confirmation' => 'New-password-123!'];
        $this->post('/reset-password', $input)->assertSessionHasErrors('email');
        $this->travel(61)->minutes();
        $input['token'] = $token;
        $this->post('/reset-password', $input)->assertSessionHasErrors('email');
        $this->travelBack();
        $input['token'] = Password::createToken($user);
        $user->forceFill(['enabled' => false])->save();
        $this->post('/reset-password', $input)->assertSessionHasErrors('email');
        $this->assertSame($before, $user->fresh()->password);
        $this->assertFalse($user->fresh()->enabled);
    }

    public function test_delivery_requires_configured_smtp_and_recovery_requests_are_throttled(): void
    {
        Notification::fake();
        $user = User::factory()->create();
        $this->post('/forgot-password', ['email' => $user->email])->assertSessionHasErrors('delivery');
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email]);
        Notification::assertNothingSent();
        $this->smtp();
        for ($i = 0; $i < 4; $i++) {
            $this->post('/forgot-password', ['email' => 'missing@example.test'])->assertRedirect();
        }
        $this->post('/forgot-password', ['email' => $user->email])->assertStatus(429);
    }
}
