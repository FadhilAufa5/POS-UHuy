<?php

namespace App\Http\Requests\Team;

use App\Concerns\PasswordValidationRules;
use App\Enums\BusinessRole;
use App\Models\BusinessMembership;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class StoreTeamMemberRequest extends FormRequest
{
    use PasswordValidationRules;

    public function authorize(): bool
    {
        return $this->user()?->can('create', BusinessMembership::class) ?? false;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => Str::lower(trim($this->input('email')))]);
        }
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

        $existingUser = is_string($this->input('email'))
            ? User::where('email', $this->input('email'))->exists()
            : false;

        return [
            'name' => [$existingUser ? 'nullable' : 'required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255'],
            'role' => ['required', 'string', Rule::in($assignableValues)],
            'password' => $existingUser
                ? ['nullable', 'string']
                : [...$this->passwordRules()],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'role.in' => 'Anda tidak diizinkan menetapkan peran tersebut.',
            'name.required' => 'Silakan masukkan nama lengkap anggota tim baru.',
            'password.required' => 'Silakan atur kata sandi awal untuk akun baru.',
        ];
    }
}
