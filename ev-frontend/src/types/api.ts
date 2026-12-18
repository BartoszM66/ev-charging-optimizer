export interface Charger {
    id: number;
    name: string;
    location: string;
    maxPowerKw: number;
}

export interface DailyEnergyMix {
    date: string;
    averageMix: Record<string, number>;
    cleanEnergyPercentage: number;
    intervalCount: number;
    complete: boolean;
}

export interface OptimalWindow {
    startTime: string;
    endTime: string;
    averageCleanEnergyPerc: number;
}

export interface Reservation {
    id: number;
    chargerId: number;
    chargerName: string;
    chargerLocation: string;
    chargerMaxPowerKw: number;
    startTime: string;
    endTime: string;
    createdAt: string | null;
}

export interface ReservationRequest {
    chargerId: number;
    startTime: string;
    endTime: string;
}

export interface ApiErrorResponse {
    timestamp: string;
    status: number;
    error: string;
    message: string;
    path: string;
}
