package pl.bartosz.evcharging.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import pl.bartosz.evcharging.dto.CarbonIntensityResponse;
import pl.bartosz.evcharging.dto.CarbonIntensityResponse.GenerationMix;
import pl.bartosz.evcharging.dto.CarbonIntensityResponse.IntensityData;
import pl.bartosz.evcharging.dto.DailyEnergyMixResponse;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EnergyMixServiceTest {

    @Mock
    private CarbonIntensityService carbonIntensityService;

    private EnergyMixService energyMixService;

    @BeforeEach
    void setUp() {
        Clock fixedClock = Clock.fixed(Instant.parse("2026-12-18T10:00:00Z"), ZoneOffset.UTC);
        energyMixService = new EnergyMixService(carbonIntensityService, fixedClock);
    }

    @Test
    void shouldAggregateByDayFilterOutOfRangeAndDeduplicateSlots() {
        List<IntensityData> slots = List.of(
                // Spoza zakresu (poprzedni dzień) - powinno zostać odrzucone
                slot("2026-12-17T23:30Z", "2026-12-18T00:00Z", 10, 0, 0, 0, 0, 90),
                // Dzień 1 - slot 1 (clean: 60%)
                slot("2026-12-18T00:00Z", "2026-12-18T00:30Z", 40, 0, 10, 10, 0, 40),
                // Duplikat powyższego slotu - powinno zostać odrzucone
                slot("2026-12-18T00:00Z", "2026-12-18T00:30Z", 0, 0, 0, 0, 0, 100),
                // Dzień 1 - slot 2 (clean: 80%)
                slot("2026-12-18T00:30Z", "2026-12-18T01:00Z", 60, 0, 10, 10, 0, 20),
                // Dzień 2 - slot 1 (clean: 50%)
                slot("2026-12-19T00:00Z", "2026-12-19T00:30Z", 20, 10, 5, 15, 0, 50),
                // Spoza zakresu (4. dzień) - powinno zostać odrzucone
                slot("2026-12-21T00:00Z", "2026-12-21T00:30Z", 100, 0, 0, 0, 0, 0)
        );

        when(carbonIntensityService.fetchEnergyMix(any(), any()))
                .thenReturn(new CarbonIntensityResponse(slots));

        List<DailyEnergyMixResponse> result = energyMixService.getThreeDaysAverageMix();

        assertEquals(2, result.size());

        DailyEnergyMixResponse day1 = result.get(0);
        assertEquals(LocalDate.of(2026, 12, 18), day1.date());
        assertEquals(2, day1.intervalCount());
        assertFalse(day1.complete());
        assertEquals(70.0, day1.cleanEnergyPercentage());
        assertEquals(50.0, day1.averageMix().get("wind"));
        assertEquals(30.0, day1.averageMix().get("gas"));

        DailyEnergyMixResponse day2 = result.get(1);
        assertEquals(LocalDate.of(2026, 12, 19), day2.date());
        assertEquals(1, day2.intervalCount());
        assertFalse(day2.complete());
        assertEquals(50.0, day2.cleanEnergyPercentage());
    }

    @Test
    void shouldSumUnroundedCleanAveragesBeforeRoundingTotal() {
        // Średnia wind = 31/3 (10.333...), biomass = 31/3 (10.333...)
        // Suma z surowych średnich = 62/3 -> 20.67 (nie 20.66)
        List<IntensityData> slots = List.of(
                slot("2026-12-18T00:00Z", "2026-12-18T00:30Z", 10, 0, 10, 0, 0, 80),
                slot("2026-12-18T00:30Z", "2026-12-18T01:00Z", 10, 0, 10, 0, 0, 80),
                slot("2026-12-18T01:00Z", "2026-12-18T01:30Z", 11, 0, 11, 0, 0, 78)
        );

        when(carbonIntensityService.fetchEnergyMix(any(), any()))
                .thenReturn(new CarbonIntensityResponse(slots));

        List<DailyEnergyMixResponse> result = energyMixService.getThreeDaysAverageMix();

        assertEquals(1, result.size());
        assertEquals(10.33, result.get(0).averageMix().get("wind"));
        assertEquals(10.33, result.get(0).averageMix().get("biomass"));
        assertEquals(20.67, result.get(0).cleanEnergyPercentage());
    }

    @Test
    void shouldReturnEmptyListWhenApiReturnsNoData() {
        when(carbonIntensityService.fetchEnergyMix(any(), any()))
                .thenReturn(new CarbonIntensityResponse(List.of()));

        assertTrue(energyMixService.getThreeDaysAverageMix().isEmpty());
    }

    private IntensityData slot(
            String from, String to,
            double wind, double solar, double biomass, double nuclear, double hydro, double gas
    ) {
        return new IntensityData(from, to, List.of(
                new GenerationMix("wind", wind),
                new GenerationMix("solar", solar),
                new GenerationMix("biomass", biomass),
                new GenerationMix("nuclear", nuclear),
                new GenerationMix("hydro", hydro),
                new GenerationMix("gas", gas)
        ));
    }
}
