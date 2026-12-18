import type {
    ApiErrorResponse,
    Charger,
    DailyEnergyMix,
    OptimalWindow,
    Reservation,
    ReservationRequest,
} from '../types/api';

const API_BASE_URL = (
    import.meta.env.VITE_API_URL || 'http://localhost:8080/api'
).replace(/\/$/, '');

export class ApiError extends Error {
    readonly status: number;

    constructor(status: number, message: string) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
    }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers);
    if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }

    let response: Response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            ...options,
            headers,
        });
    } catch {
        throw new ApiError(
            0,
            'Nie udało się połączyć z serwerem. Sprawdź, czy backend działa.'
        );
    }

    if (!response.ok) {
        const fallbackMessage = `Wystąpił błąd serwera (HTTP ${response.status}).`;
        let message = fallbackMessage;
        try {
            const errorBody = (await response.json()) as Partial<ApiErrorResponse>;
            if (errorBody.message) {
                message = errorBody.message;
            }
        } catch {
            message = fallbackMessage;
        }
        throw new ApiError(response.status, message);
    }

    if (response.status === 204) {
        return undefined as T;
    }

    return (await response.json()) as T;
}

export const evApi = {
    getChargers: () => request<Charger[]>('/chargers'),

    getEnergyMix: () => request<DailyEnergyMix[]>('/energy-mix'),

    getOptimalWindow: (hours: number) =>
        request<OptimalWindow>(`/optimal-window?hours=${hours}`),

    getReservations: () => request<Reservation[]>('/reservations'),

    createReservation: (payload: ReservationRequest) =>
        request<Reservation>('/reservations', {
            method: 'POST',
            body: JSON.stringify(payload),
        }),

    cancelReservation: (id: number) =>
        request<void>(`/reservations/${id}`, {
            method: 'DELETE',
        }),
};
