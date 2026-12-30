<?php

namespace App\Http\Middleware;

use App\Models\BusinessMembership;
use App\Support\TenantContext;
use Closure;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Context;
use Symfony\Component\HttpFoundation\Response;

class ResolveTenant
{
    public function __construct(private readonly TenantContext $tenant) {}

    /**
     * Resolve and verify the active business tenant for the authenticated user.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user === null) {
            $this->tenant->clear(enforced: false);

            return $next($request);
        }

        Context::add('user_id', $user->id);

        /** @var Collection<int, BusinessMembership> $memberships */
        $memberships = $user->activeMemberships()
            ->with('business')
            ->orderBy('joined_at')
            ->orderBy('id')
            ->get()
            ->filter(static fn (BusinessMembership $membership): bool => $membership->business->is_active)
            ->values();

        if ($memberships->isEmpty()) {
            if ($user->current_business_id !== null) {
                $user->forceFill(['current_business_id' => null])->saveQuietly();
            }

            $this->tenant->set(null, null, $memberships, enforced: true);

            return $next($request);
        }

        $activeMembership = $user->current_business_id !== null
            ? $memberships->firstWhere('business_id', $user->current_business_id)
            : null;

        if ($activeMembership === null) {
            $activeMembership = $memberships->first(
                static fn (BusinessMembership $membership): bool => $membership->business->hasCompletedOnboarding(),
            ) ?? $memberships->first();

            $user->forceFill(['current_business_id' => $activeMembership->business_id])->saveQuietly();
        }

        $this->tenant->set(
            $activeMembership->business,
            $activeMembership,
            $memberships,
            enforced: true,
        );

        return $next($request);
    }
}
