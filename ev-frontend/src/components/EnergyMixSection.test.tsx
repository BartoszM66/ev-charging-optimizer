import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { DailyEnergyMix } from '../types/api';
import { EnergyMixSection } from './EnergyMixSection';

const sampleDays: DailyEnergyMix[] = [
    {
        date: '2026-12-18',
        averageMix: { wind: 56.48, nuclear: 11.06, biomass: 6.17, solar: 1.55, gas: 24.03 },
        cleanEnergyPercentage: 75.26,
        intervalCount: 48,
        complete: true,
    },
    {
        date: '2026-12-19',
        averageMix: { wind: 50.6, nuclear: 12.53, biomass: 6.45, solar: 2.21, gas: 25.78 },
        cleanEnergyPercentage: 71.79,
        intervalCount: 36,
        complete: false,
    },
];

describe('EnergyMixSection', () => {
    it('highlights the cleanest day and warns about missing/incomplete API data', () => {
        render(
            <EnergyMixSection
                days={sampleDays}
                loading={false}
                error={null}
                onRefresh={vi.fn()}
            />
        );

        expect(screen.getByText('75.26%')).toBeInTheDocument();
        expect(screen.getByText('71.79%')).toBeInTheDocument();
        expect(screen.getAllByText('Najczystszy dzień')).toHaveLength(1);
        expect(screen.getByText('Sloty: 48/48')).toBeInTheDocument();
        expect(screen.getByText('Sloty: 36/48')).toBeInTheDocument();
        expect(screen.getByText('Dane niepełne')).toBeInTheDocument();

        const warning = screen.getByRole('status');
        expect(warning).toHaveTextContent('2 z 3 dni');
        expect(warning).toHaveTextContent('niepełną liczbę slotów');
    });

    it('shows an error alert and triggers refresh on button click', async () => {
        const user = userEvent.setup();
        const onRefresh = vi.fn();

        render(
            <EnergyMixSection
                days={[]}
                loading={false}
                error="Zewnętrzne API Carbon Intensity jest chwilowo niedostępne."
                onRefresh={onRefresh}
            />
        );

        expect(screen.getByRole('alert')).toHaveTextContent('chwilowo niedostępne');
        await user.click(screen.getByRole('button', { name: 'Odśwież' }));
        expect(onRefresh).toHaveBeenCalledTimes(1);
    });
});
