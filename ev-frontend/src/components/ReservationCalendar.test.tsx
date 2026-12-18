import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Charger, Reservation } from '../types/api';
import { ReservationCalendar } from './ReservationCalendar';

const chargers: Charger[] = [
    { id: 1, name: 'Charger A1', location: 'Krakow', maxPowerKw: 22 },
    { id: 2, name: 'Charger B2', location: 'Warszawa', maxPowerKw: 50 },
];

describe('ReservationCalendar', () => {
    it('splits overnight reservation across two calendar days and filters by charger', async () => {
        const user = userEvent.setup();
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();

        const overnightStart = new Date(year, month, 15, 23, 0, 0).toISOString();
        const overnightEnd = new Date(year, month, 16, 2, 0, 0).toISOString();

        const reservations: Reservation[] = [
            {
                id: 1,
                chargerId: 1,
                chargerName: 'Charger A1',
                chargerLocation: 'Krakow',
                chargerMaxPowerKw: 22,
                startTime: overnightStart,
                endTime: overnightEnd,
                createdAt: null,
            },
            {
                id: 2,
                chargerId: 2,
                chargerName: 'Charger B2',
                chargerLocation: 'Warszawa',
                chargerMaxPowerKw: 50,
                startTime: new Date(year, month, 18, 10, 0, 0).toISOString(),
                endTime: new Date(year, month, 18, 12, 0, 0).toISOString(),
                createdAt: null,
            },
        ];

        render(<ReservationCalendar reservations={reservations} chargers={chargers} />);

        expect(screen.getByText('23:00–24:00')).toBeInTheDocument();
        expect(screen.getByText('00:00–02:00')).toBeInTheDocument();
        expect(screen.getByText('10:00–12:00')).toBeInTheDocument();

        await user.selectOptions(screen.getByLabelText('Ładowarka w kalendarzu'), '2');

        expect(screen.queryByText('23:00–24:00')).not.toBeInTheDocument();
        expect(screen.queryByText('00:00–02:00')).not.toBeInTheDocument();
        expect(screen.getByText('10:00–12:00')).toBeInTheDocument();
    });

    it('switches months using navigation buttons', async () => {
        const user = userEvent.setup();
        const now = new Date();
        const nextMonthLabel = new Intl.DateTimeFormat('pl-PL', {
            month: 'long',
            year: 'numeric',
        }).format(new Date(now.getFullYear(), now.getMonth() + 1, 1));

        render(<ReservationCalendar reservations={[]} chargers={chargers} />);

        await user.click(screen.getByRole('button', { name: 'Następny miesiąc' }));
        expect(screen.getByText(nextMonthLabel)).toBeInTheDocument();
    });
});
