import type { Reservation } from '../types/api';

function escapeCsvValue(value: string | number): string {
    const str = String(value);
    if (/[",\n\r;]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

function escapeIcsText(value: string): string {
    return value
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r?\n/g, '\\n');
}

function formatIcsUtc(isoString: string): string {
    return new Date(isoString)
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}Z$/, 'Z');
}

function triggerDownload(content: string, filename: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

export function getDurationHours(startIso: string, endIso: string): number {
    const diffMs = new Date(endIso).getTime() - new Date(startIso).getTime();
    return Math.round((diffMs / 3_600_000) * 100) / 100;
}

export function exportReservationsToCsv(
    reservations: Reservation[],
    filename = 'rezerwacje-ev.csv'
) {
    const header = [
        'ID',
        'Ładowarka',
        'Lokalizacja',
        'Moc (kW)',
        'Początek (UTC)',
        'Koniec (UTC)',
        'Czas trwania (h)',
    ];

    const rows = reservations.map((r) => [
        r.id,
        r.chargerName,
        r.chargerLocation,
        r.chargerMaxPowerKw,
        r.startTime,
        r.endTime,
        getDurationHours(r.startTime, r.endTime),
    ]);

    const csvContent = [header, ...rows]
        .map((row) => row.map(escapeCsvValue).join(','))
        .join('\r\n');

    triggerDownload(`\uFEFF${csvContent}`, filename, 'text/csv;charset=utf-8;');
}

export function exportReservationsToIcs(
    reservations: Reservation[],
    filename = 'rezerwacje-ev.ics'
) {
    const dtStamp = formatIcsUtc(new Date().toISOString());

    const events = reservations.map((r) => {
        const duration = getDurationHours(r.startTime, r.endTime);
        const description = `Ładowarka: ${r.chargerName} (${r.chargerMaxPowerKw} kW)\nCzas ładowania: ${duration} h`;
        return [
            'BEGIN:VEVENT',
            `UID:reservation-${r.id}@ev-charging-optimizer`,
            `DTSTAMP:${dtStamp}`,
            `DTSTART:${formatIcsUtc(r.startTime)}`,
            `DTEND:${formatIcsUtc(r.endTime)}`,
            `SUMMARY:${escapeIcsText(`Ładowanie EV: ${r.chargerName}`)}`,
            `LOCATION:${escapeIcsText(r.chargerLocation)}`,
            `DESCRIPTION:${escapeIcsText(description)}`,
            'END:VEVENT',
        ].join('\r\n');
    });

    const icsContent = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//EV Charging Optimizer//PL',
        'CALSCALE:GREGORIAN',
        ...events,
        'END:VCALENDAR',
    ].join('\r\n');

    triggerDownload(icsContent, filename, 'text/calendar;charset=utf-8;');
}
