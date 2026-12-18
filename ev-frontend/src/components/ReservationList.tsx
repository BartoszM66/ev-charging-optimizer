import { useState } from 'react';
import {
    AlertTriangle,
    Calendar,
    Download,
    FileSpreadsheet,
    ListChecks,
    Loader2,
    MapPin,
    RefreshCw,
    Trash2,
} from 'lucide-react';
import { ApiError } from '../services/api';
import type { Charger, Reservation } from '../types/api';
import { formatDateTimeLocal, formatUtcTime } from '../utils/energy';
import {
    exportReservationsToCsv,
    exportReservationsToIcs,
    getDurationHours,
} from '../utils/export';

interface ReservationListProps {
    reservations: Reservation[];
    chargers: Charger[];
    loading: boolean;
    error: string | null;
    onRefresh: () => void;
    onCancel: (id: number) => Promise<void>;
}

export function ReservationList({
                                    reservations,
                                    chargers,
                                    loading,
                                    error,
                                    onRefresh,
                                    onCancel,
                                }: ReservationListProps) {
    const [chargerFilter, setChargerFilter] = useState<string>('all');
    const [confirmingId, setConfirmingId] = useState<number | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

    const filteredReservations =
        chargerFilter === 'all'
            ? reservations
            : reservations.filter((r) => String(r.chargerId) === chargerFilter);

    async function handleConfirmCancel(id: number) {
        setDeletingId(id);
        setActionError(null);
        try {
            await onCancel(id);
            setConfirmingId(null);
        } catch (err) {
            if (err instanceof ApiError) {
                setActionError(err.message);
            } else {
                setActionError('Nie udało się anulować rezerwacji.');
            }
        } finally {
            setDeletingId(null);
        }
    }

    return (
        <section className="card" aria-labelledby="reservation-list-heading">
            <div className="card-header">
                <div>
                    <h2 id="reservation-list-heading" className="card-title">
                        <ListChecks size={20} color="var(--accent)" />
                        Lista rezerwacji ({filteredReservations.length})
                    </h2>
                    <p className="card-subtitle">
                        Przeglądaj aktywne rezerwacje, anuluj wybrane terminy lub eksportuj
                        je do pliku.
                    </p>
                </div>

                <div className="header-actions" style={{ flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => exportReservationsToCsv(filteredReservations)}
                        disabled={filteredReservations.length === 0}
                    >
                        <FileSpreadsheet size={15} />
                        CSV
                    </button>
                    <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => exportReservationsToIcs(filteredReservations)}
                        disabled={filteredReservations.length === 0}
                    >
                        <Download size={15} />
                        .ics
                    </button>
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
            </div>

            {chargers.length > 0 && (
                <div className="field" style={{ maxWidth: 340, marginBottom: 16 }}>
                    <label htmlFor="list-charger-filter">Filtruj po ładowarce</label>
                    <select
                        id="list-charger-filter"
                        value={chargerFilter}
                        onChange={(e) => setChargerFilter(e.target.value)}
                    >
                        <option value="all">Wszystkie ładowarki</option>
                        {chargers.map((charger) => (
                            <option key={charger.id} value={String(charger.id)}>
                                {charger.name}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {(error || actionError) && (
                <div className="alert alert-error" role="alert">
                    <AlertTriangle size={18} />
                    <span>{actionError ?? error}</span>
                </div>
            )}

            {loading && reservations.length === 0 && (
                <div className="empty-state">
                    <Loader2 size={20} className="spin" /> Pobieranie listy rezerwacji...
                </div>
            )}

            {!loading && filteredReservations.length === 0 && (
                <div className="empty-state">
                    Brak rezerwacji do wyświetlenia.
                </div>
            )}

            {filteredReservations.length > 0 && (
                <ul className="reservation-list">
                    {filteredReservations.map((reservation) => {
                        const duration = getDurationHours(
                            reservation.startTime,
                            reservation.endTime
                        );
                        const isConfirming = confirmingId === reservation.id;
                        const isDeleting = deletingId === reservation.id;

                        return (
                            <li key={reservation.id} className="reservation-item">
                                <div className="reservation-main">
                                    <div className="reservation-title">
                                        {reservation.chargerName}{' '}
                                        <span className="badge badge-neutral">
                      {reservation.chargerMaxPowerKw} kW
                    </span>{' '}
                                        <span className="badge badge-clean">{duration} h</span>
                                    </div>
                                    <div className="reservation-sub">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={14} />
                        {reservation.chargerLocation}
                    </span>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Calendar size={14} />
                                            {formatDateTimeLocal(reservation.startTime)} –{' '}
                                            {formatDateTimeLocal(reservation.endTime)}
                    </span>
                                        <span className="field-hint">
                      UTC: {formatUtcTime(reservation.startTime)} –{' '}
                                            {formatUtcTime(reservation.endTime)}
                    </span>
                                    </div>
                                </div>

                                <div className="reservation-actions">
                                    <button
                                        type="button"
                                        className="btn btn-secondary btn-sm"
                                        onClick={() =>
                                            exportReservationsToIcs(
                                                [reservation],
                                                `rezerwacja-${reservation.id}.ics`
                                            )
                                        }
                                        title="Dodaj do kalendarza (.ics)"
                                    >
                                        <Download size={14} />
                                        .ics
                                    </button>

                                    {isConfirming ? (
                                        <>
                                            <button
                                                type="button"
                                                className="btn btn-danger btn-sm"
                                                onClick={() => handleConfirmCancel(reservation.id)}
                                                disabled={isDeleting}
                                            >
                                                {isDeleting && <Loader2 size={14} className="spin" />}
                                                Potwierdź
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-secondary btn-sm"
                                                onClick={() => setConfirmingId(null)}
                                                disabled={isDeleting}
                                            >
                                                Wróć
                                            </button>
                                        </>
                                    ) : (
                                        <button
                                            type="button"
                                            className="btn btn-danger btn-sm"
                                            onClick={() => setConfirmingId(reservation.id)}
                                        >
                                            <Trash2 size={14} />
                                            Anuluj
                                        </button>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
