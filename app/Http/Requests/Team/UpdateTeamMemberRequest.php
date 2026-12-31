<?php

namespace App\Http\Requests\Team;

use App\Enums\BusinessRole;
use App\Enums\MembershipStatus;
use App\Models\BusinessMembership;
use App\Support\TenantContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateTeamMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        $membership = $this->route('membership');

        return $membership instanceof BusinessMembership && ($this->user()?->can('update', $membership) ?? false);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $actorRole = app(TenantContext::class)->role();
        $assignableValues = $actorRole !== null
            ? array_map(static fn (BusinessRole $role): string => $role->value, BusinessRole::assignableBy($actorRole))
            : [];

        return [
            'role' => ['required', 'string', Rule::in($assignableValues)],
            'status' => ['required', 'string', Rule::enum(MembershipStatus::class)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'role.in' => 'Anda tidak diizinkan menetapkan peran tersebut.',
        ];
    }
}
