import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, evApi } from '../services/api';
import type { Charger, Reservation } from '../types/api';
import { ReservationForm } from './ReservationForm';

const chargers: Charger[] = [
    { id: 1, name: 'Charger A1', location: 'Krakow', maxPowerKw: 22 },
    { id: 2, name: 'Charger B2', location: 'Warszawa', maxPowerKw: 50 },
];

describe('ReservationForm', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('rejects a start time in the past without calling the API', async () => {
        const user = userEvent.setup();
        const spy = vi.spyOn(evApi, 'createReservation');

        render(
            <ReservationForm
                chargers={chargers}
                loadingChargers={false}
                chargersError={null}
                selectedChargerId={1}
                onChargerChange={vi.fn()}
                suggestedWindow={null}
                onCreated={vi.fn()}
            />
        );

        fireEvent.change(screen.getByLabelText('Początek (czas lokalny)'), {
            target: { value: '2020-01-01T10:00' },
        });
        await user.click(screen.getByRole('button', { name: 'Zarezerwuj ładowarkę' }));

        expect(screen.getByRole('alert')).toHaveTextContent(
            'Rezerwacja nie może zaczynać się w przeszłości.'
        );
        expect(spy).not.toHaveBeenCalled();
    });

    it('creates a reservation and notifies parent on success', async () => {
        const user = userEvent.setup();
        const onCreated = vi.fn();
        const createdReservation: Reservation = {
            id: 10,
            chargerId: 1,
            chargerName: 'Charger A1',
            chargerLocation: 'Krakow',
            chargerMaxPowerKw: 22,
            startTime: '2030-06-15T08:00:00Z',
            endTime: '2030-06-15T11:00:00Z',
            createdAt: '2026-12-18T18:00:00Z',
        };

        const spy = vi
            .spyOn(evApi, 'createReservation')
            .mockResolvedValueOnce(createdReservation);

        render(
            <ReservationForm
                chargers={chargers}
                loadingChargers={false}
                chargersError={null}
                selectedChargerId={1}
                onChargerChange={vi.fn()}
                suggestedWindow={null}
                onCreated={onCreated}
            />
        );

        fireEvent.change(screen.getByLabelText('Początek (czas lokalny)'), {
            target: { value: '2030-06-15T10:00' },
        });
        await user.selectOptions(screen.getByLabelText('Czas ładowania'), '3');
        await user.click(screen.getByRole('button', { name: 'Zarezerwuj ładowarkę' }));

        expect(spy).toHaveBeenCalledTimes(1);
        expect(await screen.findByRole('status')).toHaveTextContent('Zarezerwowano Charger A1');
        expect(onCreated).toHaveBeenCalledWith(createdReservation);
    });

    it('displays conflict error when the charger slot is already taken', async () => {
        const user = userEvent.setup();
        vi.spyOn(evApi, 'createReservation').mockRejectedValueOnce(
            new ApiError(409, 'Wybrany termin dla tej ładowarki jest już zajęty.')
        );

        render(
            <ReservationForm
                chargers={chargers}
                loadingChargers={false}
                chargersError={null}
                selectedChargerId={1}
                onChargerChange={vi.fn()}
                suggestedWindow={null}
                onCreated={vi.fn()}
            />
        );

        fireEvent.change(screen.getByLabelText('Początek (czas lokalny)'), {
            target: { value: '2030-06-15T10:00' },
        });
        await user.click(screen.getByRole('button', { name: 'Zarezerwuj ładowarkę' }));

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Wybrany termin dla tej ładowarki jest już zajęty.'
        );
    });
});
