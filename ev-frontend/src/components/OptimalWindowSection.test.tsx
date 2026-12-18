import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, evApi } from '../services/api';
import type { OptimalWindow } from '../types/api';
import { OptimalWindowSection } from './OptimalWindowSection';

describe('OptimalWindowSection', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('fetches optimal window for selected hours and passes it to reservation form', async () => {
        const user = userEvent.setup();
        const onUseWindow = vi.fn();
        const mockWindow: OptimalWindow = {
            startTime: '2026-12-19T23:00:00Z',
            endTime: '2026-12-20T04:00:00Z',
            averageCleanEnergyPerc: 81.25,
        };

        const spy = vi.spyOn(evApi, 'getOptimalWindow').mockResolvedValueOnce(mockWindow);

        render(<OptimalWindowSection onUseWindow={onUseWindow} />);

        await user.click(screen.getByRole('radio', { name: '5 h' }));
        await user.click(screen.getByRole('button', { name: /Znajdź najczystsze okno \(5 h\)/ }));

        expect(spy).toHaveBeenCalledWith(5);
        expect(await screen.findByText('81.25%')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Użyj tego terminu w rezerwacji/ }));
        expect(onUseWindow).toHaveBeenCalledWith(mockWindow, 5);
    });

    it('displays API error message when window calculation fails', async () => {
        const user = userEvent.setup();
        vi.spyOn(evApi, 'getOptimalWindow').mockRejectedValueOnce(
            new ApiError(503, 'Brak wystarczającej liczby danych z Carbon Intensity API.')
        );

        render(<OptimalWindowSection onUseWindow={vi.fn()} />);

        await user.click(screen.getByRole('button', { name: /Znajdź najczystsze okno/ }));

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Brak wystarczającej liczby danych z Carbon Intensity API.'
        );
    });
});
