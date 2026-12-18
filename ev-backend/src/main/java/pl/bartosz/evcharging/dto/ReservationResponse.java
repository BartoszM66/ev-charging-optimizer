package pl.bartosz.evcharging.dto;

import pl.bartosz.evcharging.model.Charger;
import pl.bartosz.evcharging.model.Reservation;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;

public record ReservationResponse(
        Long id,
        Long chargerId,
        String chargerName,
        String chargerLocation,
        int chargerMaxPowerKw,
        OffsetDateTime startTime,
        OffsetDateTime endTime,
        OffsetDateTime createdAt
) {
    public static ReservationResponse from(Reservation reservation) {
        Charger charger = reservation.getCharger();
        return new ReservationResponse(
                reservation.getId(),
                charger.getId(),
                charger.getName(),
                charger.getLocation(),
                charger.getMaxPowerKw(),
                toUtc(reservation.getStartTime()),
                toUtc(reservation.getEndTime()),
                toUtc(reservation.getCreatedAt())
        );
    }

    private static OffsetDateTime toUtc(OffsetDateTime value) {
        return value != null ? value.withOffsetSameInstant(ZoneOffset.UTC) : null;
    }
}
