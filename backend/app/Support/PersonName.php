<?php

namespace App\Support;

/**
 * Splits the corporate "full_name" (APELLIDOS NOMBRES or APELLIDOS, NOMBRES) into last and first names.
 * Name particles (de, del, la...) stay attached to the following word, so "DE LA ROSA" counts as one surname.
 */
final class PersonName
{
    private const PARTICLES = ['de', 'del', 'la', 'las', 'los', 'da', 'das', 'do', 'dos', 'van', 'von', 'y', 'san', 'santa'];

    /** @return array{last_name:string, first_name:string} */
    public static function split(string $fullName): array
    {
        $fullName = trim((string) preg_replace('/\s+/', ' ', $fullName));

        if ($fullName === '') {
            return ['last_name' => '', 'first_name' => ''];
        }

        if (str_contains($fullName, ',')) {
            [$last, $first] = array_map('trim', explode(',', $fullName, 2));

            return ['last_name' => self::titleCase($last), 'first_name' => self::titleCase($first)];
        }

        $groups = self::groups($fullName);
        // Venezuelan names usually carry two surnames; with two words only the first one is the surname.
        $surnames = count($groups) <= 2 ? 1 : 2;

        return [
            'last_name' => self::titleCase(implode(' ', array_slice($groups, 0, $surnames))),
            'first_name' => self::titleCase(implode(' ', array_slice($groups, $surnames))),
        ];
    }

    /** First surname + first name, e.g. "Medina José" from "Medina Estrada" / "José Félix". */
    public static function short(string $firstName, string $lastName): string
    {
        $first = self::groups($firstName)[0] ?? '';
        $last = self::groups($lastName)[0] ?? '';

        return trim($first.' '.$last);
    }

    /** @return list<string> Words of the name with particles glued to the following word. */
    private static function groups(string $name): array
    {
        $groups = [];
        $pending = '';

        foreach (preg_split('/\s+/', trim($name), -1, PREG_SPLIT_NO_EMPTY) ?: [] as $word) {
            if (in_array(mb_strtolower($word), self::PARTICLES, true)) {
                $pending .= $word.' ';

                continue;
            }

            $groups[] = $pending.$word;
            $pending = '';
        }

        if ($pending !== '') {
            $groups[] = trim($pending);
        }

        return $groups;
    }

    private static function titleCase(string $value): string
    {
        $words = array_map(
            fn (string $w) => in_array(mb_strtolower($w), self::PARTICLES, true) ? mb_strtolower($w) : mb_convert_case($w, MB_CASE_TITLE, 'UTF-8'),
            preg_split('/\s+/', trim($value), -1, PREG_SPLIT_NO_EMPTY) ?: [],
        );

        // A name never starts with a lowercase particle ("De La Rosa" as a whole surname reads better capitalised).
        if ($words !== []) {
            $words[0] = mb_convert_case($words[0], MB_CASE_TITLE, 'UTF-8');
        }

        return implode(' ', $words);
    }
}
