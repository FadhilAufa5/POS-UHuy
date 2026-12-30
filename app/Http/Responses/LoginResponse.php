<?php

namespace App\Http\Responses;

use App\Models\BusinessMembership;
use Illuminate\Http\JsonResponse;
use Laravel\Fortify\Contracts\LoginResponse as LoginResponseContract;
use Symfony\Component\HttpFoundation\Response;

class LoginResponse implements LoginResponseContract
{
    public function toResponse($request): Response
    {
        if ($request->wantsJson()) {
            return new JsonResponse(['two_factor' => false]);
        }

        $user = $request->user();

        if ($user === null) {
            return redirect()->route('login');
        }

        $hasOnboardedBusiness = $user->activeMemberships()
            ->with('business')
            ->get()
            ->contains(static fn (BusinessMembership $membership): bool => $membership->business->hasCompletedOnboarding());

        if (! $hasOnboardedBusiness) {
            return redirect()->route('onboarding.show');
        }

        return redirect()->intended(route('dashboard'));
    }
}
