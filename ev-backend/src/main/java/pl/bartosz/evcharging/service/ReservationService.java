package pl.bartosz.evcharging.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import pl.bartosz.evcharging.dto.ReservationRequest;
import pl.bartosz.evcharging.dto.ReservationResponse;
import pl.bartosz.evcharging.model.Charger;
import pl.bartosz.evcharging.model.Reservation;
import pl.bartosz.evcharging.repository.ChargerRepository;
import pl.bartosz.evcharging.repository.ReservationRepository;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Service
public class ReservationService {

    private static final long SECONDS_IN_HOUR = 3600L;
    private static final long MIN_DURATION_SECONDS = SECONDS_IN_HOUR;
    private static final long MAX_DURATION_SECONDS = 6 * SECONDS_IN_HOUR;

    private final ChargerRepository chargerRepository;
    private final ReservationRepository reservationRepository;
    private final Clock clock;

    public ReservationService(
            ChargerRepository chargerRepository,
            ReservationRepository reservationRepository,
            Clock clock
    ) {
        this.chargerRepository = chargerRepository;
        this.reservationRepository = reservationRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<ReservationResponse> getAllReservations() {
        return reservationRepository.findAllWithChargerOrderByStartTimeAsc().stream()
                .map(ReservationResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ReservationResponse> getReservationsForCharger(Long chargerId) {
        if (!chargerRepository.existsById(chargerId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Nie znaleziono ładowarki.");
        }
        return reservationRepository.findByChargerIdWithChargerOrderByStartTimeAsc(chargerId).stream()
                .map(ReservationResponse::from)
                .toList();
    }

    @Transactional
    public ReservationResponse createReservation(ReservationRequest request) {
        OffsetDateTime start = request.startTime().withOffsetSameInstant(ZoneOffset.UTC);
        OffsetDateTime end = request.endTime().withOffsetSameInstant(ZoneOffset.UTC);

        if (start.isBefore(OffsetDateTime.now(clock))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rezerwacja nie może zaczynać się w przeszłości.");
        }

        if (!end.isAfter(start)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Czas zakończenia musi być po czasie rozpoczęcia.");
        }

        Duration duration = Duration.between(start, end);
        long seconds = duration.toSeconds();
        if (duration.getNano() != 0
                || seconds % SECONDS_IN_HOUR != 0
                || seconds < MIN_DURATION_SECONDS
                || seconds > MAX_DURATION_SECONDS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rezerwacja musi trwać od 1 do 6 pełnych godzin.");
        }

        Charger charger = chargerRepository.findByIdForUpdate(request.chargerId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Nie znaleziono ładowarki."));

        if (reservationRepository.existsOverlappingReservation(charger.getId(), start, end)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Wybrany termin dla tej ładowarki jest już zajęty.");
        }

        Reservation reservation = Reservation.builder()
                .charger(charger)
                .startTime(start)
                .endTime(end)
                .build();

        return ReservationResponse.from(reservationRepository.save(reservation));
    }

    @Transactional
    public void cancelReservation(Long id) {
        if (!reservationRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Nie znaleziono rezerwacji o podanym ID.");
        }
        reservationRepository.deleteById(id);
    }
}
