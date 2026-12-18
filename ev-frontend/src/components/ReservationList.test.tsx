import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../services/api';
import type { Charger, Reservation } from '../types/api';
import { ReservationList } from './ReservationList';

const chargers: Charger[] = [
    { id: 1, name: 'Charger A1', location: 'Krakow', maxPowerKw: 22 },
    { id: 2, name: 'Charger B2', location: 'Warszawa', maxPowerKw: 50 },
];

const reservations: Reservation[] = [
    {
        id: 1,
        chargerId: 1,
        chargerName: 'Charger A1',
        chargerLocation: 'Krakow',
        chargerMaxPowerKw: 22,
        startTime: '2030-06-15T10:00:00Z',
        endTime: '2030-06-15T12:00:00Z',
        createdAt: null,
    },
    {
        id: 2,
        chargerId: 2,
        chargerName: 'Charger B2',
        chargerLocation: 'Warszawa',
        chargerMaxPowerKw: 50,
        startTime: '2030-06-16T10:00:00Z',
        endTime: '2030-06-16T13:00:00Z',
        createdAt: null,
    },
];

describe('ReservationList', () => {
    it('filters reservations by charger and performs two-step cancellation', async () => {
        const user = userEvent.setup();
        const onCancel = vi.fn().mockResolvedValueOnce(undefined);

        render(
            <ReservationList
                reservations={reservations}
                chargers={chargers}
                loading={false}
                error={null}
                onRefresh={vi.fn()}
                onCancel={onCancel}
            />
        );

        expect(screen.getByText('Lista rezerwacji (2)')).toBeInTheDocument();

        await user.selectOptions(screen.getByLabelText('Filtruj po ładowarce'), '2');
        expect(screen.getByText('Lista rezerwacji (1)')).toBeInTheDocument();
        expect(screen.getByText('Warszawa')).toBeInTheDocument();
        expect(screen.queryByText('Krakow')).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Anuluj' }));
        expect(onCancel).not.toHaveBeenCalled();

        await user.click(screen.getByRole('button', { name: 'Potwierdź' }));
        expect(onCancel).toHaveBeenCalledWith(2);
    });

    it('shows error alert when cancellation fails', async () => {
        const user = userEvent.setup();
        const onCancel = vi
            .fn()
            .mockRejectedValueOnce(new ApiError(404, 'Nie znaleziono rezerwacji o podanym ID.'));

        render(
            <ReservationList
                reservations={[reservations[0]]}
                chargers={chargers}
                loading={false}
                error={null}
                onRefresh={vi.fn()}
                onCancel={onCancel}
            />
        );

        await user.click(screen.getByRole('button', { name: 'Anuluj' }));
        await user.click(screen.getByRole('button', { name: 'Potwierdź' }));

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Nie znaleziono rezerwacji o podanym ID.'
        );
    });
});
