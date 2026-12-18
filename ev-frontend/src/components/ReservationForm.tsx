import { useState } from 'react';
import type { FormEvent } from 'react';
import {
    AlertTriangle,
    CheckCircle2,
    Loader2,
    PlusCircle,
} from 'lucide-react';
import { ApiError, evApi } from '../services/api';
import type { Charger, OptimalWindow, Reservation } from '../types/api';
import {
    formatDateTimeLocal,
    formatUtcTime,
    toDateTimeLocalInputValue,
} from '../utils/energy';

export interface SuggestedWindowSelection {
    id: number;
    window: OptimalWindow;
    hours: number;
}

interface ReservationFormProps {
    chargers: Charger[];
    loadingChargers: boolean;
    chargersError: string | null;
    selectedChargerId: number | null;
    onChargerChange: (chargerId: number) => void;
    suggestedWindow: SuggestedWindowSelection | null;
    onCreated: (reservation: Reservation) => void;
}

function getDefaultStartInput(): string {
    const date = new Date();
    date.setHours(date.getHours() + 1, 0, 0, 0);
    return toDateTimeLocalInputValue(date.toISOString());
}

function isStartTimeInPast(date: Date): boolean {
    return date.getTime() < Date.now();
}


export function ReservationForm({
                                    chargers,
                                    loadingChargers,
                                    chargersError,
                                    selectedChargerId,
                                    onChargerChange,
                                    suggestedWindow,
                                    onCreated,
                                }: ReservationFormProps) {
    const [startTimeInput, setStartTimeInput] = useState<string>(() =>
        suggestedWindow
            ? toDateTimeLocalInputValue(suggestedWindow.window.startTime)
            : getDefaultStartInput()
    );
    const [durationHours, setDurationHours] = useState<number>(() =>
        suggestedWindow ? suggestedWindow.hours : 2
    );
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    const parsedStart = startTimeInput ? new Date(startTimeInput) : null;
    const isStartValid = parsedStart !== null && !Number.isNaN(parsedStart.getTime());
    const computedEnd = isStartValid
        ? new Date(parsedStart.getTime() + durationHours * 3_600_000)
        : null;

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);
        setSuccess(null);

        if (selectedChargerId === null) {
            setError('Wybierz ładowarkę z listy.');
            return;
        }

        if (!isStartValid || !parsedStart || !computedEnd) {
            setError('Podaj prawidłową datę i godzinę rozpoczęcia.');
            return;
        }

        if (isStartTimeInPast(parsedStart)) {
            setError('Rezerwacja nie może zaczynać się w przeszłości.');
            return;
        }

        setSubmitting(true);
        try {
            const created = await evApi.createReservation({
                chargerId: selectedChargerId,
                startTime: parsedStart.toISOString(),
                endTime: computedEnd.toISOString(),
            });
            setSuccess(
                `Zarezerwowano ${created.chargerName} (${formatDateTimeLocal(
                    created.startTime
                )} – ${formatDateTimeLocal(created.endTime)}).`
            );
            onCreated(created);
        } catch (err) {
            if (err instanceof ApiError) {
                setError(err.message);
            } else {
                setError('Nie udało się utworzyć rezerwacji.');
            }
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <section className="card" aria-labelledby="reservation-form-heading">
            <div className="card-header">
                <div>
                    <h2 id="reservation-form-heading" className="card-title">
                        <PlusCircle size={20} color="var(--accent)" />
                        Nowa rezerwacja
                    </h2>
                    <p className="card-subtitle">
                        Wybierz ładowarkę i dowolny termin trwający od 1 do 6 pełnych godzin.
                    </p>
                </div>
            </div>

            {chargersError && (
                <div className="alert alert-error" role="alert">
                    <AlertTriangle size={18} />
                    <span>{chargersError}</span>
                </div>
            )}

            {suggestedWindow && (
                <div className="alert alert-info" role="status">
                    <CheckCircle2 size={18} />
                    <span>
            Podstawiono najczystsze okno ({suggestedWindow.hours} h,{' '}
                        {suggestedWindow.window.averageCleanEnergyPerc.toFixed(2)}% czystej
            energii). Sprawdź ładowarkę i zatwierdź.
          </span>
                </div>
            )}

            {error && (
                <div className="alert alert-error" role="alert">
                    <AlertTriangle size={18} />
                    <span>{error}</span>
                </div>
            )}

            {success && (
                <div className="alert alert-success" role="status">
                    <CheckCircle2 size={18} />
                    <span>{success}</span>
                </div>
            )}

            <form className="form-grid" onSubmit={handleSubmit} noValidate>
                <div className="field">
                    <label htmlFor="charger-select">Ładowarka</label>
                    <select
                        id="charger-select"
                        value={selectedChargerId ?? ''}
                        onChange={(e) => onChargerChange(Number(e.target.value))}
                        disabled={loadingChargers || chargers.length === 0}
                    >
                        {chargers.length === 0 && (
                            <option value="">
                                {loadingChargers ? 'Ładowanie listy...' : 'Brak dostępnych ładowarek'}
                            </option>
                        )}
                        {chargers.map((charger) => (
                            <option key={charger.id} value={charger.id}>
                                {charger.name} — {charger.location} ({charger.maxPowerKw} kW)
                            </option>
                        ))}
                    </select>
                </div>

                <div className="field-row">
                    <div className="field">
                        <label htmlFor="reservation-start">Początek (czas lokalny)</label>
                        <input
                            id="reservation-start"
                            type="datetime-local"
                            value={startTimeInput}
                            onChange={(e) => setStartTimeInput(e.target.value)}
                        />
                    </div>

                    <div className="field">
                        <label htmlFor="reservation-duration">Czas ładowania</label>
                        <select
                            id="reservation-duration"
                            value={durationHours}
                            onChange={(e) => setDurationHours(Number(e.target.value))}
                        >
                            {[1, 2, 3, 4, 5, 6].map((h) => (
                                <option key={h} value={h}>
                                    {h} h
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {computedEnd && parsedStart && (
                    <p className="field-hint" style={{ margin: 0 }}>
                        Koniec: <strong>{formatDateTimeLocal(computedEnd.toISOString())}</strong>{' '}
                        (UTC: {formatUtcTime(parsedStart.toISOString())} –{' '}
                        {formatUtcTime(computedEnd.toISOString())})
                    </p>
                )}

                <div>
                    <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={submitting || loadingChargers || chargers.length === 0}
                    >
                        {submitting ? (
                            <Loader2 size={16} className="spin" />
                        ) : (
                            <PlusCircle size={16} />
                        )}
                        Zarezerwuj ładowarkę
                    </button>
                </div>
            </form>
        </section>
    );
}
