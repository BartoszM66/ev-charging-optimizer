package pl.bartosz.evcharging.service;

import org.springframework.stereotype.Service;
import pl.bartosz.evcharging.dto.CarbonIntensityResponse;
import pl.bartosz.evcharging.dto.CarbonIntensityResponse.GenerationMix;
import pl.bartosz.evcharging.dto.CarbonIntensityResponse.IntensityData;
import pl.bartosz.evcharging.dto.DailyEnergyMixResponse;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class EnergyMixService {

    public static final Set<String> CLEAN_FUELS = Set.of(
            "biomass", "nuclear", "hydro", "wind", "solar"
    );
    private static final int EXPECTED_SLOTS_PER_DAY = 48;

    private final CarbonIntensityService carbonIntensityService;
    private final Clock clock;

    public EnergyMixService(CarbonIntensityService carbonIntensityService, Clock clock) {
        this.carbonIntensityService = carbonIntensityService;
        this.clock = clock;
    }

    public List<DailyEnergyMixResponse> getThreeDaysAverageMix() {
        LocalDate today = LocalDate.ofInstant(clock.instant(), ZoneOffset.UTC);
        OffsetDateTime windowStart = today.atStartOfDay().atOffset(ZoneOffset.UTC);
        OffsetDateTime windowEnd = today.plusDays(3).atStartOfDay().atOffset(ZoneOffset.UTC);

        CarbonIntensityResponse response = carbonIntensityService.fetchEnergyMix(windowStart, windowEnd);
        if (response == null || response.data() == null || response.data().isEmpty()) {
            return List.of();
        }

        Map<OffsetDateTime, IntensityData> uniqueSlots = new TreeMap<>();
        for (IntensityData slot : response.data()) {
            if (slot == null || slot.from() == null || slot.generationmix() == null || slot.generationmix().isEmpty()) {
                continue;
            }
            OffsetDateTime slotStart = OffsetDateTime.parse(slot.from()).withOffsetSameInstant(ZoneOffset.UTC);
            if (!slotStart.isBefore(windowStart) && slotStart.isBefore(windowEnd)) {
                uniqueSlots.putIfAbsent(slotStart, slot);
            }
        }

        Map<LocalDate, List<IntensityData>> byDay = uniqueSlots.entrySet().stream()
                .collect(Collectors.groupingBy(
                        entry -> entry.getKey().toLocalDate(),
                        TreeMap::new,
                        Collectors.mapping(Map.Entry::getValue, Collectors.toList())
                ));

        List<DailyEnergyMixResponse> result = new ArrayList<>();
        for (Map.Entry<LocalDate, List<IntensityData>> entry : byDay.entrySet()) {
            LocalDate date = entry.getKey();
            List<IntensityData> slots = entry.getValue();

            Map<String, Double> sumByFuel = new TreeMap<>();
            Map<String, Integer> countByFuel = new HashMap<>();

            for (IntensityData slot : slots) {
                for (GenerationMix mix : slot.generationmix()) {
                    String fuel = mix.fuel().toLowerCase();
                    sumByFuel.merge(fuel, mix.perc(), Double::sum);
                    countByFuel.merge(fuel, 1, Integer::sum);
                }
            }

            Map<String, Double> avgMix = new TreeMap<>();
            double cleanSumRaw = 0.0;

            for (Map.Entry<String, Double> fuelEntry : sumByFuel.entrySet()) {
                String fuel = fuelEntry.getKey();
                int count = countByFuel.getOrDefault(fuel, 1);
                double avgRaw = fuelEntry.getValue() / count;
                avgMix.put(fuel, roundTwoDecimals(avgRaw));

                if (CLEAN_FUELS.contains(fuel)) {
                    cleanSumRaw += avgRaw;
                }
            }

            int intervalCount = slots.size();
            result.add(new DailyEnergyMixResponse(
                    date,
                    avgMix,
                    roundTwoDecimals(cleanSumRaw),
                    intervalCount,
                    intervalCount == EXPECTED_SLOTS_PER_DAY
            ));
        }

        return result;
    }

    private double roundTwoDecimals(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
