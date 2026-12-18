package pl.bartosz.evcharging.service;

import org.springframework.stereotype.Service;
import pl.bartosz.evcharging.dto.CarbonIntensityResponse;
import pl.bartosz.evcharging.dto.CarbonIntensityResponse.IntensityData;
import pl.bartosz.evcharging.dto.OptimalWindowResponse;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
public class ChargingOptimizerService {

    private static final Duration SLOT_DURATION = Duration.ofMinutes(30);

    private final CarbonIntensityService carbonIntensityService;
    private final Clock clock;

    public ChargingOptimizerService(CarbonIntensityService carbonIntensityService, Clock clock) {
        this.carbonIntensityService = carbonIntensityService;
        this.clock = clock;
    }

    public OptimalWindowResponse findOptimalWindow(int durationHours) {
        if (durationHours < 1 || durationHours > 6) {
            throw new IllegalArgumentException("Czas ładowania musi być pełną liczbą godzin z przedziału 1–6.");
        }

        int slotsNeeded = durationHours * 2;
        LocalDate tomorrow = LocalDate.ofInstant(clock.instant(), ZoneOffset.UTC).plusDays(1);
        OffsetDateTime windowStart = tomorrow.atStartOfDay().atOffset(ZoneOffset.UTC);
        OffsetDateTime windowEnd = tomorrow.plusDays(2).atStartOfDay().atOffset(ZoneOffset.UTC);

        CarbonIntensityResponse response = carbonIntensityService.fetchEnergyMix(windowStart, windowEnd);
        if (response == null || response.data() == null || response.data().isEmpty()) {
            throw new IllegalStateException("Brak danych z Carbon Intensity API dla dwóch kolejnych dni.");
        }

        Map<OffsetDateTime, ParsedSlot> uniqueSlots = new TreeMap<>();
        for (IntensityData slot : response.data()) {
            if (slot == null || slot.from() == null || slot.to() == null
                    || slot.generationmix() == null || slot.generationmix().isEmpty()) {
                continue;
            }
            OffsetDateTime from = OffsetDateTime.parse(slot.from()).withOffsetSameInstant(ZoneOffset.UTC);
            OffsetDateTime to = OffsetDateTime.parse(slot.to()).withOffsetSameInstant(ZoneOffset.UTC);

            if (!from.isBefore(windowStart)
                    && from.isBefore(windowEnd)
                    && Duration.between(from, to).equals(SLOT_DURATION)) {
                uniqueSlots.putIfAbsent(from, new ParsedSlot(from, to, calculateCleanEnergyPerc(slot)));
            }
        }

        List<ParsedSlot> slots = new ArrayList<>(uniqueSlots.values());
        if (slots.size() < slotsNeeded) {
            throw new IllegalStateException("Brak wystarczającej liczby danych z Carbon Intensity API dla wybranego czasu ładowania.");
        }

        int currentStartIdx = 0;
        double currentSum = 0.0;
        int bestStartIdx = -1;
        double maxSum = 0.0;

        for (int i = 0; i < slots.size(); i++) {
            if (i > 0 && !slots.get(i).from().isEqual(slots.get(i - 1).to())) {
                currentStartIdx = i;
                currentSum = 0.0;
            }

            currentSum += slots.get(i).cleanPerc();
            int currentLength = i - currentStartIdx + 1;

            if (currentLength > slotsNeeded) {
                currentSum -= slots.get(currentStartIdx).cleanPerc();
                currentStartIdx++;
                currentLength = slotsNeeded;
            }

            if (currentLength == slotsNeeded && (bestStartIdx == -1 || currentSum > maxSum)) {
                maxSum = currentSum;
                bestStartIdx = currentStartIdx;
            }
        }

        if (bestStartIdx == -1) {
            throw new IllegalStateException("Brak ciągłego zakresu danych z Carbon Intensity API dla podanego czasu ładowania.");
        }

        double exactSum = 0.0;
        for (int i = bestStartIdx; i < bestStartIdx + slotsNeeded; i++) {
            exactSum += slots.get(i).cleanPerc();
        }

        OffsetDateTime bestStart = slots.get(bestStartIdx).from();
        OffsetDateTime bestEnd = slots.get(bestStartIdx + slotsNeeded - 1).to();
        double avgCleanPerc = Math.round((exactSum / slotsNeeded) * 100.0) / 100.0;

        return new OptimalWindowResponse(bestStart, bestEnd, avgCleanPerc);
    }

    private double calculateCleanEnergyPerc(IntensityData data) {
        return data.generationmix().stream()
                .filter(mix -> EnergyMixService.CLEAN_FUELS.contains(mix.fuel().toLowerCase()))
                .mapToDouble(CarbonIntensityResponse.GenerationMix::perc)
                .sum();
    }

    private record ParsedSlot(OffsetDateTime from, OffsetDateTime to, double cleanPerc) {}
}
