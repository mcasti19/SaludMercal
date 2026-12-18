<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\AuditLogResource;
use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class AuditLogController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', AuditLog::class);

        $logs = $this->filteredQuery($request)
            ->with(['user', 'location'])
            ->latest('id')
            ->paginate($this->perPage($request));

        return AuditLogResource::collection($logs);
    }

    public function summary(Request $request): JsonResponse
    {
        $this->authorize('viewAny', AuditLog::class);

        $base = $this->filteredQuery($request, includeEventFilter: false);

        return response()->json([
            'total' => (clone $base)->count(),
            'logins' => (clone $base)->where('event', 'login')->count(),
            'failed_logins' => (clone $base)->where('event', 'login_failed')->count(),
            'changes' => (clone $base)->whereIn('event', ['created', 'updated', 'deleted'])->count(),
            'approvals_rejections' => (clone $base)->whereIn('event', ['approved', 'rejected'])->count(),
        ]);
    }

    private function filteredQuery(Request $request, bool $includeEventFilter = true): Builder
    {
        return AuditLog::query()
            ->visibleTo($request->user())
            ->when($request->filled('user_id'), fn (Builder $q) => $q->where('user_id', $request->integer('user_id')))
            ->when($request->filled('location_id'), fn (Builder $q) => $q->where('location_id', $request->integer('location_id')))
            ->when($includeEventFilter && $request->filled('event'), function (Builder $q) use ($request) {
                $events = array_values(array_filter(array_map('trim', explode(',', $request->string('event')->toString()))));

                if (count($events) === 1) {
                    $q->where('event', $events[0]);
                } elseif (count($events) > 1) {
                    $q->whereIn('event', $events);
                }
            })
            ->when($request->filled('auditable_type'), function (Builder $q) use ($request) {
                $types = array_values(array_filter(array_map('trim', explode(',', $request->string('auditable_type')->toString()))));

                $q->where(function (Builder $sub) use ($types) {
                    foreach ($types as $type) {
                        $sub->orWhere('auditable_type', 'like', '%\\'.$type);
                    }
                });
            })
            ->when($request->filled('auditable_id'), fn (Builder $q) => $q->where('auditable_id', $request->integer('auditable_id')))
            ->when($request->filled('date_from'), fn (Builder $q) => $q->whereDate('created_at', '>=', $request->string('date_from')->toString()))
            ->when($request->filled('date_to'), fn (Builder $q) => $q->whereDate('created_at', '<=', $request->string('date_to')->toString()))
            ->when($request->filled('search'), function (Builder $q) use ($request) {
                $term = trim($request->string('search')->toString());
                $like = '%'.$term.'%';

                $q->where(function (Builder $sub) use ($term, $like) {
                    $sub->where('ip_address', 'like', $like)
                        ->orWhere('event', 'like', $like)
                        ->orWhereHas('user', function (Builder $uq) use ($like) {
                            $uq->where('name', 'like', $like)
                                ->orWhere('username', 'like', $like)
                                ->orWhere('email', 'like', $like);
                        });

                    if (ctype_digit($term)) {
                        $sub->orWhere('auditable_id', (int) $term);
                    }
                });
            });
    }
}
