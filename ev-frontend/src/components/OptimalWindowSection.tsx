import { useState } from 'react';
import {
    AlertTriangle,
    ArrowDownRight,
    Clock,
    Loader2,
    Sparkles,
} from 'lucide-react';
import { ApiError, evApi } from '../services/api';
import type { OptimalWindow } from '../types/api';
import { formatDateTimeLocal, formatUtcTime } from '../utils/energy';

const DURATION_OPTIONS = [1, 2, 3, 4, 5, 6] as const;

interface OptimalWindowSectionProps {
    onUseWindow: (window: OptimalWindow, hours: number) => void;
}

export function OptimalWindowSection({ onUseWindow }: OptimalWindowSectionProps) {
    const [hours, setHours] = useState<number>(3);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<{
        window: OptimalWindow;
        hours: number;
    } | null>(null);

    async function handleSearch() {
        setLoading(true);
        setError(null);
        try {
            const windowData = await evApi.getOptimalWindow(hours);
            setResult({ window: windowData, hours });
        } catch (err) {
            setResult(null);
            if (err instanceof ApiError) {
                setError(err.message);
            } else {
                setError('Nie udało się wyznaczyć optymalnego okna ładowania.');
            }
        } finally {
            setLoading(false);
        }
    }

    return (
        <section className="card" aria-labelledby="optimal-window-heading">
            <div className="card-header">
                <div>
                    <h2 id="optimal-window-heading" className="card-title">
                        <Sparkles size={20} color="var(--accent)" />
                        Najlepsze okno ładowania
                    </h2>
                    <p className="card-subtitle">
                        Wybierz czas ładowania (1–6 pełnych godzin), aby znaleźć najczystszy
                        przedział w prognozie na dwa kolejne dni.
                    </p>
                </div>
            </div>

            <div>
                <span className="field-hint">Czas ładowania</span>
                <div
                    className="duration-picker"
                    role="radiogroup"
                    aria-label="Czas ładowania w godzinach"
                >
                    {DURATION_OPTIONS.map((option) => (
                        <button
                            key={option}
                            type="button"
                            role="radio"
                            aria-checked={hours === option}
                            className={`duration-btn ${
                                hours === option ? 'duration-btn-active' : ''
                            }`}
                            onClick={() => setHours(option)}
                        >
                            {option} h
                        </button>
                    ))}
                </div>

                <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleSearch}
                    disabled={loading}
                >
                    {loading ? (
                        <Loader2 size={16} className="spin" />
                    ) : (
                        <Clock size={16} />
                    )}
                    Znajdź najczystsze okno ({hours} h)
                </button>
            </div>

            {error && (
                <div className="alert alert-error" role="alert" style={{ marginTop: 16, marginBottom: 0 }}>
                    <AlertTriangle size={18} />
                    <span>{error}</span>
                </div>
            )}

            {result && (
                <div className="optimal-result" aria-live="polite">
                    <div className="optimal-stats">
                        <div>
                            <div className="optimal-stat-label">Początek</div>
                            <div className="optimal-stat-value">
                                {formatDateTimeLocal(result.window.startTime)}
                            </div>
                            <div className="optimal-stat-sub">
                                UTC: {formatUtcTime(result.window.startTime)}
                            </div>
                        </div>

                        <div>
                            <div className="optimal-stat-label">Koniec</div>
                            <div className="optimal-stat-value">
                                {formatDateTimeLocal(result.window.endTime)}
                            </div>
                            <div className="optimal-stat-sub">
                                UTC: {formatUtcTime(result.window.endTime)}
                            </div>
                        </div>

                        <div>
                            <div className="optimal-stat-label">Śr. czysta energia</div>
                            <div className="optimal-stat-value optimal-stat-highlight">
                                {result.window.averageCleanEnergyPerc.toFixed(2)}%
                            </div>
                            <div className="optimal-stat-sub">
                                Czas: {result.hours} h
                            </div>
                        </div>
                    </div>

                    <div>
                        <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onUseWindow(result.window, result.hours)}
                        >
                            <ArrowDownRight size={15} />
                            Użyj tego terminu w rezerwacji
                        </button>
                    </div>
                </div>
            )}
        </section>
    );
}
