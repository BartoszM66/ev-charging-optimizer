export const CLEAN_FUELS = new Set([
    'biomass',
    'nuclear',
    'hydro',
    'wind',
    'solar',
]);

export const FUEL_ORDER = [
    'wind',
    'solar',
    'nuclear',
    'hydro',
    'biomass',
    'gas',
    'coal',
    'imports',
    'other',
] as const;

export const FUEL_META: Record<string, { label: string; color: string }> = {
    wind: { label: 'Wiatr', color: '#16a34a' },
    solar: { label: 'Słońce', color: '#eab308' },
    nuclear: { label: 'Atom', color: '#0284c7' },
    hydro: { label: 'Woda', color: '#06b6d4' },
    biomass: { label: 'Biomasa', color: '#65a30d' },
    gas: { label: 'Gaz', color: '#f97316' },
    coal: { label: 'Węgiel', color: '#52525b' },
    imports: { label: 'Import', color: '#8b5cf6' },
    other: { label: 'Inne', color: '#94a3b8' },
};

export function getFuelMeta(fuel: string): { label: string; color: string } {
    const key = fuel.toLowerCase();
    return FUEL_META[key] ?? { label: fuel, color: '#94a3b8' };
}

export function formatDayHeader(isoDate: string): string {
    const [year, month, day] = isoDate.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return new Intl.DateTimeFormat('pl-PL', {
        weekday: 'short',
        day: 'numeric',
        month: 'long',
        timeZone: 'UTC',
    }).format(date);
}

export function getRelativeDayLabel(isoDate: string): string {
    const todayUtc = new Date().toISOString().slice(0, 10);
    const [y, m, d] = todayUtc.split('-').map(Number);
    const tomorrowUtc = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
    const dayAfterUtc = new Date(Date.UTC(y, m - 1, d + 2)).toISOString().slice(0, 10);

    if (isoDate === todayUtc) return 'Dziś';
    if (isoDate === tomorrowUtc) return 'Jutro';
    if (isoDate === dayAfterUtc) return 'Pojutrze';
    return 'Prognoza';
}

export function formatDateTimeLocal(isoString: string): string {
    return new Intl.DateTimeFormat('pl-PL', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(isoString));
}

export function formatUtcTime(isoString: string): string {
    return new Intl.DateTimeFormat('pl-PL', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
    }).format(new Date(isoString));
}

export function toDateTimeLocalInputValue(isoString: string): string {
    const date = new Date(isoString);
    const localMs = date.getTime() - date.getTimezoneOffset() * 60_000;
    return new Date(localMs).toISOString().slice(0, 16);
}
