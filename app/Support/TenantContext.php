<?php

namespace App\Support;

use App\Enums\BusinessRole;
use App\Enums\Permission;
use App\Models\Business;
use App\Models\BusinessMembership;
use Closure;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Context;
use LogicException;

class TenantContext
{
    private ?Business $business = null;

    private ?BusinessMembership $membership = null;

    /**
     * @var Collection<int, BusinessMembership>|null
     */
    private ?Collection $memberships = null;

    private bool $enforced = false;

    /**
     * @param  Collection<int, BusinessMembership>|null  $memberships
     */
    public function set(
        ?Business $business,
        ?BusinessMembership $membership,
        ?Collection $memberships = null,
        bool $enforced = true,
    ): void {
        $this->business = $business;
        $this->membership = $membership;
        $this->memberships = $memberships;
        $this->enforced = $enforced;

        if ($business !== null) {
            Context::add('business_id', $business->id);
        } else {
            Context::forget('business_id');
        }
    }

    public function clear(bool $enforced = false): void
    {
        $this->business = null;
        $this->membership = null;
        $this->memberships = null;
        $this->enforced = $enforced;

        Context::forget('business_id');
    }

    /**
     * Temporarily execute a callback scoped to a specific business, restoring the previous context afterward.
     *
     * @template TReturn
     *
     * @param  Closure(): TReturn  $callback
     * @return TReturn
     */
    public function runForBusiness(Business $business, Closure $callback): mixed
    {
        $previousBusiness = $this->business;
        $previousMembership = $this->membership;
        $previousMemberships = $this->memberships;
        $previousEnforced = $this->enforced;

        $this->set($business, null, $previousMemberships, enforced: true);

        try {
            return $callback();
        } finally {
            $this->set(
                $previousBusiness,
                $previousMembership,
                $previousMemberships,
                enforced: $previousEnforced,
            );
        }
    }

    public function isEnforced(): bool
    {
        return $this->enforced;
    }

    public function business(): ?Business
    {
        return $this->business;
    }

    public function businessId(): ?int
    {
        return $this->business?->id;
    }

    public function businessOrFail(): Business
    {
        if ($this->business === null) {
            throw new LogicException('No active business context is resolved.');
        }

        return $this->business;
    }

    public function businessIdOrFail(): int
    {
        return $this->businessOrFail()->id;
    }

    public function membership(): ?BusinessMembership
    {
        return $this->membership;
    }

    /**
     * @return Collection<int, BusinessMembership>
     */
    public function memberships(): Collection
    {
        return $this->memberships ?? collect();
    }

    public function role(): ?BusinessRole
    {
        return $this->membership?->role;
    }

    public function hasBusiness(): bool
    {
        return $this->business !== null;
    }

    public function hasPermission(Permission $permission): bool
    {
        return $this->membership?->hasPermission($permission) ?? false;
    }
}
