package pl.bartosz.evcharging.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import pl.bartosz.evcharging.dto.ReservationRequest;
import pl.bartosz.evcharging.dto.ReservationResponse;
import pl.bartosz.evcharging.model.Charger;
import pl.bartosz.evcharging.model.Reservation;
import pl.bartosz.evcharging.repository.ChargerRepository;
import pl.bartosz.evcharging.repository.ReservationRepository;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReservationServiceTest {

    @Mock
    private ChargerRepository chargerRepository;

    @Mock
    private ReservationRepository reservationRepository;

    private Clock fixedClock;
    private ReservationService reservationService;
    private Charger sampleCharger;

    @BeforeEach
    void setUp() {
        fixedClock = Clock.fixed(Instant.parse("2026-12-18T12:00:00Z"), ZoneOffset.UTC);
        reservationService = new ReservationService(chargerRepository, reservationRepository, fixedClock);
        sampleCharger = Charger.builder()
                .id(1L)
                .name("Charger A1")
                .location("Krakow")
                .maxPowerKw(22)
                .build();
    }

    @Test
    void shouldCreateReservationAndNormalizeTimesToUtc() {
        ReservationRequest request = new ReservationRequest(
                1L,
                OffsetDateTime.parse("2026-12-20T12:00:00+02:00"),
                OffsetDateTime.parse("2026-12-20T14:00:00+02:00")
        );

        when(chargerRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(sampleCharger));
        when(reservationRepository.existsOverlappingReservation(
                1L,
                OffsetDateTime.parse("2026-12-20T10:00:00Z"),
                OffsetDateTime.parse("2026-12-20T12:00:00Z")
        )).thenReturn(false);
        when(reservationRepository.save(any(Reservation.class))).thenAnswer(invocation -> {
            Reservation r = invocation.getArgument(0);
            r.setId(42L);
            r.setCreatedAt(OffsetDateTime.now(fixedClock));
            return r;
        });

        ReservationResponse response = reservationService.createReservation(request);

        assertEquals(42L, response.id());
        assertEquals(1L, response.chargerId());
        assertEquals("Charger A1", response.chargerName());
        assertEquals(OffsetDateTime.parse("2026-12-20T10:00:00Z"), response.startTime());
        assertEquals(OffsetDateTime.parse("2026-12-20T12:00:00Z"), response.endTime());
    }

    @Test
    void shouldRejectReservationInThePast() {
        ReservationRequest request = new ReservationRequest(
                1L,
                OffsetDateTime.parse("2026-12-18T11:59:59Z"),
                OffsetDateTime.parse("2026-12-18T13:59:59Z")
        );

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> reservationService.createReservation(request)
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verifyNoInteractions(reservationRepository);
    }

    @Test
    void shouldRejectNonFullHourOrExtraSecondsDuration() {
        ReservationRequest ninetyMinutes = new ReservationRequest(
                1L,
                OffsetDateTime.parse("2026-12-20T10:00:00Z"),
                OffsetDateTime.parse("2026-12-20T11:30:00Z")
        );
        ReservationRequest extraSeconds = new ReservationRequest(
                1L,
                OffsetDateTime.parse("2026-12-20T10:00:00Z"),
                OffsetDateTime.parse("2026-12-20T11:00:30Z")
        );

        assertEquals(HttpStatus.BAD_REQUEST,
                assertThrows(ResponseStatusException.class, () -> reservationService.createReservation(ninetyMinutes)).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST,
                assertThrows(ResponseStatusException.class, () -> reservationService.createReservation(extraSeconds)).getStatusCode());
    }

    @Test
    void shouldRejectDurationLongerThanSixHours() {
        ReservationRequest sevenHours = new ReservationRequest(
                1L,
                OffsetDateTime.parse("2026-12-20T10:00:00Z"),
                OffsetDateTime.parse("2026-12-20T17:00:00Z")
        );

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> reservationService.createReservation(sevenHours)
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void shouldRejectWhenChargerNotFound() {
        ReservationRequest request = new ReservationRequest(
                99L,
                OffsetDateTime.parse("2026-12-20T10:00:00Z"),
                OffsetDateTime.parse("2026-12-20T12:00:00Z")
        );
        when(chargerRepository.findByIdForUpdate(99L)).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> reservationService.createReservation(request)
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void shouldRejectOverlappingReservationWithConflict() {
        ReservationRequest request = new ReservationRequest(
                1L,
                OffsetDateTime.parse("2026-12-20T10:00:00Z"),
                OffsetDateTime.parse("2026-12-20T12:00:00Z")
        );
        when(chargerRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(sampleCharger));
        when(reservationRepository.existsOverlappingReservation(1L, request.startTime(), request.endTime()))
                .thenReturn(true);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> reservationService.createReservation(request)
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        verify(reservationRepository, never()).save(any());
    }

    @Test
    void shouldCancelExistingReservation() {
        when(reservationRepository.existsById(1L)).thenReturn(true);

        reservationService.cancelReservation(1L);

        verify(reservationRepository).deleteById(1L);
    }

    @Test
    void shouldThrowNotFoundWhenCancelingMissingReservation() {
        when(reservationRepository.existsById(99L)).thenReturn(false);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> reservationService.cancelReservation(99L)
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
        verify(reservationRepository, never()).deleteById(any());
    }

    @Test
    void shouldThrowNotFoundWhenListingReservationsForMissingCharger() {
        when(chargerRepository.existsById(99L)).thenReturn(false);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> reservationService.getReservationsForCharger(99L)
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }
}
