package pl.bartosz.evcharging.dto;

import java.time.LocalDate;
import java.util.Map;

public record DailyEnergyMixResponse(
        LocalDate date,
        Map<String, Double> averageMix,
        double cleanEnergyPercentage,
        int intervalCount,
        boolean complete
) {}
