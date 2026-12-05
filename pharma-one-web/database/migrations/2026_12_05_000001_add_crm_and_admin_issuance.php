<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $t) {
            $t->foreignId('issued_by')->nullable()->constrained('users');
            $t->text('issuance_note')->nullable();
            $t->string('payment_reference', 190)->nullable();
        });
        Schema::create('leads', function (Blueprint $t) {
            $t->id();
            $t->foreignId('created_by')->constrained('users');
            $t->foreignId('assigned_to')->nullable()->constrained('users');
            $t->string('store_name', 160);
            $t->string('name', 120);
            $t->string('phone', 10)->unique();
            $t->string('email', 190)->nullable();
            $t->string('source', 120)->nullable();
            $t->string('status', 24)->default('new')->index();
            $t->dateTime('next_at')->nullable()->index();
            $t->text('notes')->nullable();
            $t->timestamps();
        });
        Schema::create('lead_activities', function (Blueprint $t) {
            $t->id();
            $t->foreignId('lead_id')->constrained();
            $t->foreignId('user_id')->constrained();
            $t->text('note');
            $t->string('status', 24);
            $t->dateTime('next_at')->nullable();
            $t->timestamps();
        });
        Schema::create('support_tickets', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->foreignId('created_by')->constrained('users');
            $t->foreignId('assigned_to')->nullable()->constrained('users');
            $t->string('subject', 190);
            $t->string('priority', 20)->default('normal');
            $t->string('status', 24)->default('open')->index();
            $t->timestamps();
        });
        Schema::create('support_messages', function (Blueprint $t) {
            $t->id();
            $t->foreignId('support_ticket_id')->constrained();
            $t->foreignId('user_id')->constrained();
            $t->text('body');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['support_messages', 'support_tickets', 'lead_activities', 'leads'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('orders', function (Blueprint $t) {
            $t->dropConstrainedForeignId('issued_by');
            $t->dropColumn(['issuance_note', 'payment_reference']);
        });
    }
};
