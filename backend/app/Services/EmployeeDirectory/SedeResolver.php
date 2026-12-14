<?php

namespace App\Services\EmployeeDirectory;

use App\Models\Location;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Maps the sede/dependence text of the central directory to one of our locations, in this order:
 * 1. configured alias (exact or contained phrase), 2. exact name/code/state, 3. a state contained in the text
 * ("JEFATURA ESTADAL AMAZONAS" -> Amazonas; the longest state wins), 4. the configured default sede.
 */
class SedeResolver
{
    public function resolve(?string $sede): ?Location
    {
        $locations = Location::query()->where('is_active', true)->orderBy('id')->get();

        if ($sede === null || $this->normalise($sede) === '') {
            return $this->byReference($locations, config('employee_directory.default_sede'));
        }

        $needle = $this->normalise($sede);

        return $this->byAlias($locations, $needle)
            ?? $this->byExactMatch($locations, $needle)
            ?? $this->byContainedState($locations, $needle)
            ?? $this->byReference($locations, config('employee_directory.default_sede'));
    }

    /** @param  Collection<int, Location>  $locations */
    private function byAlias(Collection $locations, string $needle): ?Location
    {
        foreach (config('employee_directory.sede_aliases', []) as $key => $reference) {
            $key = $this->normalise((string) $key);

            if ($key !== '' && ($key === $needle || $this->containsPhrase($needle, $key))) {
                return $this->byReference($locations, $reference);
            }
        }

        return null;
    }

    /** @param  Collection<int, Location>  $locations */
    private function byExactMatch(Collection $locations, string $needle): ?Location
    {
        foreach (['name', 'code', 'state'] as $attribute) {
            $match = $locations->first(fn (Location $l) => $this->normalise((string) $l->{$attribute}) === $needle);

            if ($match) {
                return $match;
            }
        }

        return null;
    }

    /** @param  Collection<int, Location>  $locations */
    private function byContainedState(Collection $locations, string $needle): ?Location
    {
        return $locations
            ->filter(fn (Location $l) => $this->normalise((string) $l->state) !== '' && $this->containsPhrase($needle, $this->normalise((string) $l->state)))
            ->sortByDesc(fn (Location $l) => mb_strlen($this->normalise((string) $l->state)))
            ->first();
    }

    /** @param  Collection<int, Location>  $locations */
    private function byReference(Collection $locations, ?string $reference): ?Location
    {
        if ($reference === null || $reference === '') {
            return null;
        }

        return $locations->first(fn (Location $l) => strcasecmp((string) $l->code, $reference) === 0
            || $this->normalise($l->name) === $this->normalise($reference));
    }

    private function containsPhrase(string $haystack, string $phrase): bool
    {
        return str_contains(' '.$haystack.' ', ' '.$phrase.' ');
    }

    private function normalise(string $value): string
    {
        $value = Str::of(Str::ascii($value))->lower()->replaceMatches('/\b(sede|mercal|estado)\b/', ' ')->replaceMatches('/[^a-z0-9]+/', ' ');

        return trim((string) preg_replace('/\s+/', ' ', (string) $value));
    }
}
