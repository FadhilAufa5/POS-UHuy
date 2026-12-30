<?php

namespace App\Http\Responses;

use App\Models\BusinessMembership;
use Illuminate\Http\JsonResponse;
use Laravel\Fortify\Contracts\VerifyEmailResponse as VerifyEmailResponseContract;
use Symfony\Component\HttpFoundation\Response;

class VerifyEmailResponse implements VerifyEmailResponseContract
{
    public function toResponse($request): Response
    {
        if ($request->wantsJson()) {
            return new JsonResponse('', 204);
        }

        $user = $request->user();

        $hasOnboardedBusiness = $user !== null && $user->activeMemberships()
            ->with('business')
            ->get()
            ->contains(static fn (BusinessMembership $membership): bool => $membership->business->hasCompletedOnboarding());

        if (! $hasOnboardedBusiness) {
            return redirect()->route('onboarding.show', ['verified' => 1]);
        }

        return redirect()->intended(route('dashboard', ['verified' => 1]));
    }
}
