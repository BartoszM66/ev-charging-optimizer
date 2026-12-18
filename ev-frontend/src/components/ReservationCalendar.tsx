import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Charger, Reservation } from '../types/api';
import { formatDateTimeLocal } from '../utils/energy';

interface ReservationCalendarProps {
    reservations: Reservation[];
    chargers: Charger[];
}

const WEEKDAYS = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'] as const;

function formatHourMinute(date: Date): string {
    return new Intl.DateTimeFormat('pl-PL', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}

function isSameLocalDay(a: Date, b: Date): boolean {
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

export function ReservationCalendar({
                                        reservations,
                                        chargers,
                                    }: ReservationCalendarProps) {
    const [currentMonth, setCurrentMonth] = useState<Date>(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });
    const [chargerFilter, setChargerFilter] = useState<string>('all');

    const today = new Date();
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstOfMonth = new Date(year, month, 1);
    const leadingEmptyDays = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((leadingEmptyDays + daysInMonth) / 7) * 7;

    const filteredReservations =
        chargerFilter === 'all'
            ? reservations
            : reservations.filter((r) => String(r.chargerId) === chargerFilter);

    const monthLabel = new Intl.DateTimeFormat('pl-PL', {
        month: 'long',
        year: 'numeric',
    }).format(currentMonth);

    const cells = Array.from({ length: totalCells }, (_, index) => {
        const cellDate = new Date(year, month, 1 - leadingEmptyDays + index);
        const cellStart = new Date(
            cellDate.getFullYear(),
            cellDate.getMonth(),
            cellDate.getDate(),
            0,
            0,
            0,
            0
        );
        const cellEnd = new Date(
            cellDate.getFullYear(),
            cellDate.getMonth(),
            cellDate.getDate() + 1,
            0,
            0,
            0,
            0
        );

        const dayEvents = filteredReservations
            .filter((r) => {
                const start = new Date(r.startTime);
                const end = new Date(r.endTime);
                return start < cellEnd && end > cellStart;
            })
            .map((r) => {
                const start = new Date(r.startTime);
                const end = new Date(r.endTime);
                const startLabel = start < cellStart ? '00:00' : formatHourMinute(start);
                const endLabel = end >= cellEnd ? '24:00' : formatHourMinute(end);
                return {
                    reservation: r,
                    timeLabel: `${startLabel}–${endLabel}`,
                };
            });

        return {
            key: `${cellDate.getFullYear()}-${cellDate.getMonth() + 1}-${cellDate.getDate()}`,
            date: cellDate,
            isCurrentMonth: cellDate.getMonth() === month,
            isToday: isSameLocalDay(cellDate, today),
            dayEvents,
        };
    });

    const eventsInCurrentMonth = cells
        .filter((c) => c.isCurrentMonth)
        .reduce((sum, c) => sum + c.dayEvents.length, 0);

    return (
        <section className="card" aria-labelledby="calendar-heading">
            <div className="card-header">
                <div>
                    <h2 id="calendar-heading" className="card-title">
                        <CalendarDays size={20} color="var(--accent)" />
                        Kalendarz rezerwacji
                    </h2>
                    <p className="card-subtitle">
                        Zarezerwowane terminy w czasie lokalnym. Rezerwacje przechodzące
                        przez północ są widoczne w obu dniach.
                    </p>
                </div>
            </div>

            <div className="calendar-toolbar">
                <div className="calendar-nav">
                    <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        aria-label="Poprzedni miesiąc"
                        onClick={() => setCurrentMonth(new Date(year, month - 1, 1))}
                    >
                        <ChevronLeft size={16} />
                    </button>
                    <span className="calendar-month-label">{monthLabel}</span>
                    <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        aria-label="Następny miesiąc"
                        onClick={() => setCurrentMonth(new Date(year, month + 1, 1))}
                    >
                        <ChevronRight size={16} />
                    </button>
                    <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                            setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1))
                        }
                    >
                        Dziś
                    </button>
                </div>

                {chargers.length > 0 && (
                    <div className="field" style={{ minWidth: 220 }}>
                        <label htmlFor="calendar-charger-filter" className="field-hint">
                            Ładowarka w kalendarzu
                        </label>
                        <select
                            id="calendar-charger-filter"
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
            </div>

            <div className="calendar-grid" role="grid" aria-label={`Kalendarz: ${monthLabel}`}>
                {WEEKDAYS.map((day) => (
                    <div key={day} className="calendar-weekday" role="columnheader">
                        {day}
                    </div>
                ))}

                {cells.map((cell) => (
                    <div
                        key={cell.key}
                        role="gridcell"
                        className={[
                            'calendar-cell',
                            !cell.isCurrentMonth ? 'calendar-cell-outside' : '',
                            cell.isToday ? 'calendar-cell-today' : '',
                        ]
                            .filter(Boolean)
                            .join(' ')}
                    >
                        <span className="calendar-day-num">{cell.date.getDate()}</span>
                        {cell.dayEvents.map(({ reservation, timeLabel }) => (
                            <div
                                key={`${cell.key}-${reservation.id}`}
                                className="calendar-event"
                                title={`${reservation.chargerName} (${reservation.chargerLocation}): ${formatDateTimeLocal(
                                    reservation.startTime
                                )} – ${formatDateTimeLocal(reservation.endTime)}`}
                            >
                                <strong>{timeLabel}</strong> {reservation.chargerName}
                            </div>
                        ))}
                    </div>
                ))}
            </div>

            {eventsInCurrentMonth === 0 && (
                <p className="chart-caption">
                    Brak rezerwacji w wybranym miesiącu dla bieżącego filtra.
                </p>
            )}
        </section>
    );
}
