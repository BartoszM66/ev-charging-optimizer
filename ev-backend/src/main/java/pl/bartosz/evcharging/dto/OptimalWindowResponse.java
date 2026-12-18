package pl.bartosz.evcharging.dto;

import java.time.OffsetDateTime;

public record OptimalWindowResponse(
        OffsetDateTime startTime,
        OffsetDateTime endTime,
        double averageCleanEnergyPerc
) {}
