import { AlertTriangle, Leaf, Loader2, RefreshCw } from 'lucide-react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Legend,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import type { DailyEnergyMix } from '../types/api';
import {
    FUEL_ORDER,
    formatDayHeader,
    getFuelMeta,
    getRelativeDayLabel,
} from '../utils/energy';

interface EnergyMixSectionProps {
    days: DailyEnergyMix[];
    loading: boolean;
    error: string | null;
    onRefresh: () => void;
}

export function EnergyMixSection({
                                     days,
                                     loading,
                                     error,
                                     onRefresh,
                                 }: EnergyMixSectionProps) {
    const bestDay =
        days.length > 0
            ? days.reduce((best, current) =>
                current.cleanEnergyPercentage > best.cleanEnergyPercentage
                    ? current
                    : best
            )
            : null;

    const hasMissingDays = !loading && !error && days.length > 0 && days.length < 3;
    const hasIncompleteDay = days.some((d) => !d.complete);

    const presentFuels = FUEL_ORDER.filter((fuel) =>
        days.some((day) => (day.averageMix[fuel] ?? 0) > 0)
    );

    const chartData = days.map((day) => ({
        label: `${getRelativeDayLabel(day.date)} (${day.date.slice(5)})`,
        ...Object.fromEntries(presentFuels.map((fuel) => [fuel, day.averageMix[fuel] ?? 0])),
    }));

    return (
        <section className="card" aria-labelledby="energy-mix-heading">
            <div className="card-header">
                <div>
                    <h2 id="energy-mix-heading" className="card-title">
                        <Leaf size={20} color="var(--accent)" />
                        Miks energetyczny (Wielka Brytania)
                    </h2>
                    <p className="card-subtitle">
                        Średni udział źródeł energii w ujęciu dobowym (UTC). Czysta energia:
                        wiatr, słońce, atom, woda, biomasa.
                    </p>
                </div>

                <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={onRefresh}
                    disabled={loading}
                >
                    <RefreshCw size={15} className={loading ? 'spin' : undefined} />
                    Odśwież
                </button>
            </div>

            {error && (
                <div className="alert alert-error" role="alert">
                    <AlertTriangle size={18} />
                    <span>{error}</span>
                </div>
            )}

            {loading && days.length === 0 && (
                <div className="empty-state">
                    <Loader2 size={20} className="spin" /> Pobieranie prognozy miksu energetycznego...
                </div>
            )}

            {!loading && !error && days.length === 0 && (
                <div className="empty-state">
                    Brak danych z Carbon Intensity API dla najbliższych dni.
                </div>
            )}

            {(hasMissingDays || hasIncompleteDay) && (
                <div className="alert alert-warning" role="status">
                    <AlertTriangle size={18} />
                    <span>
            {hasMissingDays
                ? `Zewnętrzne API udostępniło dane tylko dla ${days.length} z 3 dni. `
                : ''}
                        {hasIncompleteDay
                            ? 'Część dni ma niepełną liczbę slotów 30-minutowych (pełna doba = 48).'
                            : ''}
          </span>
                </div>
            )}

            {days.length > 0 && (
                <>
                    <div className="day-cards-grid">
                        {days.map((day) => {
                            const isBest = bestDay?.date === day.date;
                            const topFuels = Object.entries(day.averageMix)
                                .filter(([, perc]) => perc > 0)
                                .sort(([, a], [, b]) => b - a);

                            return (
                                <article
                                    key={day.date}
                                    className={`day-card ${isBest ? 'day-card-best' : ''}`}
                                >
                                    <div className="day-card-top">
                                        <div>
                                            <div className="day-card-label">
                                                {getRelativeDayLabel(day.date)}
                                            </div>
                                            <div className="day-card-date">{formatDayHeader(day.date)}</div>
                                        </div>
                                        {isBest && (
                                            <span className="badge badge-clean">Najczystszy dzień</span>
                                        )}
                                    </div>

                                    <div>
                                        <div className="day-clean-value">
                                            {day.cleanEnergyPercentage.toFixed(2)}%
                                        </div>
                                        <div className="field-hint">udział czystej energii</div>
                                    </div>

                                    <div className="progress-track" aria-hidden="true">
                                        <div
                                            className="progress-fill"
                                            style={{
                                                width: `${Math.min(100, Math.max(0, day.cleanEnergyPercentage))}%`,
                                            }}
                                        />
                                    </div>

                                    <div className="day-meta">
                                        <span>Sloty: {day.intervalCount}/48</span>
                                        {day.complete ? (
                                            <span className="badge badge-neutral">Pełny dzień</span>
                                        ) : (
                                            <span className="badge badge-warning">Dane niepełne</span>
                                        )}
                                    </div>

                                    <ul className="fuel-mini-list">
                                        {topFuels.map(([fuel, perc]) => {
                                            const meta = getFuelMeta(fuel);
                                            return (
                                                <li key={fuel} className="fuel-mini-item">
                          <span className="fuel-label-dot">
                            <span
                                className="fuel-dot"
                                style={{ backgroundColor: meta.color }}
                            />
                              {meta.label}
                          </span>
                                                    <strong>{perc.toFixed(1)}%</strong>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </article>
                            );
                        })}
                    </div>

                    <div className="chart-wrapper">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={chartData}
                                margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
                            >
                                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                                <XAxis
                                    dataKey="label"
                                    stroke="var(--text-secondary)"
                                    fontSize={12}
                                />
                                <YAxis
                                    domain={[0, 100]}
                                    unit="%"
                                    stroke="var(--text-secondary)"
                                    fontSize={12}
                                />
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: 'var(--bg-card)',
                                        border: '1px solid var(--border)',
                                        borderRadius: '10px',
                                        color: 'var(--text-primary)',
                                    }}
                                    formatter={(value, name) => [
                                        `${Number(value ?? 0).toFixed(2)}%`,
                                        getFuelMeta(String(name ?? '')).label,
                                    ]}
                                />
                                <Legend
                                    formatter={(value) => getFuelMeta(String(value)).label}
                                    wrapperStyle={{ fontSize: '12px' }}
                                />
                                {presentFuels.map((fuel) => (
                                    <Bar
                                        key={fuel}
                                        dataKey={fuel}
                                        stackId="mix"
                                        fill={getFuelMeta(fuel).color}
                                    />
                                ))}
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    <p className="chart-caption">
                        Wykres porównuje strukturę wytwarzania energii (średnia dobowa) dla dostępnych dni.
                    </p>
                </>
            )}
        </section>
    );
}
