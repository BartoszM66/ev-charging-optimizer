package pl.bartosz.evcharging.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import pl.bartosz.evcharging.dto.CarbonIntensityResponse;
import pl.bartosz.evcharging.dto.CarbonIntensityResponse.GenerationMix;
import pl.bartosz.evcharging.dto.CarbonIntensityResponse.IntensityData;
import pl.bartosz.evcharging.dto.OptimalWindowResponse;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ChargingOptimizerServiceTest {

    @Mock
    private CarbonIntensityService carbonIntensityService;

    private ChargingOptimizerService optimizerService;

    @BeforeEach
    void setUp() {
        Clock fixedClock = Clock.fixed(Instant.parse("2026-12-18T10:00:00Z"), ZoneOffset.UTC);
        optimizerService = new ChargingOptimizerService(carbonIntensityService, fixedClock);
    }

    @Test
    void shouldFindOptimalWindowCrossingMidnight() {
        List<IntensityData> slots = List.of(
                windSlot("2026-12-19T22:00Z", "2026-12-19T22:30Z", 20),
                windSlot("2026-12-19T22:30Z", "2026-12-19T23:00Z", 30),
                windSlot("2026-12-19T23:00Z", "2026-12-19T23:30Z", 80),
                windSlot("2026-12-19T23:30Z", "2026-12-20T00:00Z", 90),
                windSlot("2026-12-20T00:00Z", "2026-12-20T00:30Z", 85),
                windSlot("2026-12-20T00:30Z", "2026-12-20T01:00Z", 65),
                windSlot("2026-12-20T01:00Z", "2026-12-20T01:30Z", 40)
        );

        when(carbonIntensityService.fetchEnergyMix(any(), any()))
                .thenReturn(new CarbonIntensityResponse(slots));

        OptimalWindowResponse result = optimizerService.findOptimalWindow(2);

        assertEquals(OffsetDateTime.parse("2026-12-19T23:00:00Z"), result.startTime());
        assertEquals(OffsetDateTime.parse("2026-12-20T01:00:00Z"), result.endTime());
        assertEquals(80.0, result.averageCleanEnergyPerc());
    }

    @Test
    void shouldNotMergeNonContiguousSlotsAcrossDataGap() {
        List<IntensityData> slots = List.of(
                windSlot("2026-12-19T10:00Z", "2026-12-19T10:30Z", 95),
                // Przerwa: brak slotu 10:30-11:00 i 11:30-12:00
                windSlot("2026-12-19T11:00Z", "2026-12-19T11:30Z", 95),
                // Jedyne ciągłe 1-godzinne okno:
                windSlot("2026-12-19T12:00Z", "2026-12-19T12:30Z", 50),
                windSlot("2026-12-19T12:30Z", "2026-12-19T13:00Z", 55)
        );

        when(carbonIntensityService.fetchEnergyMix(any(), any()))
                .thenReturn(new CarbonIntensityResponse(slots));

        OptimalWindowResponse result = optimizerService.findOptimalWindow(1);

        assertEquals(OffsetDateTime.parse("2026-12-19T12:00:00Z"), result.startTime());
        assertEquals(OffsetDateTime.parse("2026-12-19T13:00:00Z"), result.endTime());
        assertEquals(52.5, result.averageCleanEnergyPerc());
    }

    @Test
    void shouldThrowWhenNoContiguousWindowExists() {
        List<IntensityData> slots = List.of(
                windSlot("2026-12-19T10:00Z", "2026-12-19T10:30Z", 80),
                windSlot("2026-12-19T11:00Z", "2026-12-19T11:30Z", 90)
        );

        when(carbonIntensityService.fetchEnergyMix(any(), any()))
                .thenReturn(new CarbonIntensityResponse(slots));

        assertThrows(IllegalStateException.class, () -> optimizerService.findOptimalWindow(1));
    }

    @Test
    void shouldRejectDurationOutsideOneToSixHours() {
        assertThrows(IllegalArgumentException.class, () -> optimizerService.findOptimalWindow(0));
        assertThrows(IllegalArgumentException.class, () -> optimizerService.findOptimalWindow(-2));
        assertThrows(IllegalArgumentException.class, () -> optimizerService.findOptimalWindow(7));
    }

    @Test
    void shouldThrowWhenApiReturnsNullOrEmpty() {
        when(carbonIntensityService.fetchEnergyMix(any(), any())).thenReturn(null);
        assertThrows(IllegalStateException.class, () -> optimizerService.findOptimalWindow(2));
    }

    private IntensityData windSlot(String from, String to, double windPerc) {
        return new IntensityData(from, to, List.of(
                new GenerationMix("wind", windPerc),
                new GenerationMix("gas", 100.0 - windPerc)
        ));
    }
}
