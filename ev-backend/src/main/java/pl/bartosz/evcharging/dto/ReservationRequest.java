package pl.bartosz.evcharging.dto;

import jakarta.validation.constraints.NotNull;
import java.time.OffsetDateTime;

public record ReservationRequest(
        @NotNull Long chargerId,
        @NotNull OffsetDateTime startTime,
        @NotNull OffsetDateTime endTime
) {}
