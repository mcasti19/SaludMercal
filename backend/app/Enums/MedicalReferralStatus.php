<?php

namespace App\Enums;

enum MedicalReferralStatus: string
{
    case Pending = 'pending';
    case Scheduled = 'scheduled';
    case Cancelled = 'cancelled';

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
