<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\UserDirectoryService;
use App\Support\NationalId;
use App\Support\PersonName;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** "Buscar empleado por cédula" when creating a system account. */
class UserDirectoryController extends Controller
{
    public function __construct(private readonly UserDirectoryService $directory) {}

    public function lookup(Request $request): JsonResponse
    {
        $this->authorize('create', User::class);

        $request->merge(['national_id' => NationalId::normalise($request->input('national_id'))]);
        $nationalId = $request->validate(['national_id' => ['required', 'string', 'regex:'.NationalId::REGEX]])['national_id'];

        $result = $this->directory->lookup($request->user(), $nationalId);
        $message = $this->directory->message($result['status']);

        if ($result['status'] === UserDirectoryService::NOT_FOUND) {
            return response()->json(['message' => $message, 'status' => $result['status']], 404);
        }

        $record = $result['record'];
        $location = $result['location'] ?? null;
        $user = $result['user'] ?? null;

        return response()->json(['data' => [
            'status' => $result['status'],
            'message' => $message,
            'employee' => [
                'national_id' => $record->nationalId,
                'first_name' => $record->firstName,
                'last_name' => $record->lastName,
                'full_name' => trim($record->firstName.' '.$record->lastName),
                'short_name' => PersonName::short($record->firstName, $record->lastName),
                'email' => $record->email,
                'job_title' => $record->jobTitle,
                'department' => $record->department,
                'dependence' => $record->sede,
                'is_active' => $record->isActive,
                'suggested_location' => $location ? ['id' => $location->id, 'name' => $location->name] : null,
            ],
            'user' => $user ? ['id' => $user->id, 'username' => $user->username, 'role' => $user->role->value] : null,
        ]]);
    }
}
