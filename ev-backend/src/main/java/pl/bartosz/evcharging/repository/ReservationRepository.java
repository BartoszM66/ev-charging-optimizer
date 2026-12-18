package pl.bartosz.evcharging.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import pl.bartosz.evcharging.model.Reservation;

import java.time.OffsetDateTime;
import java.util.List;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    @Query("""
        SELECT r FROM Reservation r
        JOIN FETCH r.charger
        ORDER BY r.startTime ASC
    """)
    List<Reservation> findAllWithChargerOrderByStartTimeAsc();

    @Query("""
        SELECT r FROM Reservation r
        JOIN FETCH r.charger
        WHERE r.charger.id = :chargerId
        ORDER BY r.startTime ASC
    """)
    List<Reservation> findByChargerIdWithChargerOrderByStartTimeAsc(@Param("chargerId") Long chargerId);

    @Query("""
        SELECT COUNT(r) > 0 FROM Reservation r
        WHERE r.charger.id = :chargerId
          AND r.startTime < :endTime
          AND r.endTime > :startTime
    """)
    boolean existsOverlappingReservation(
            @Param("chargerId") Long chargerId,
            @Param("startTime") OffsetDateTime startTime,
            @Param("endTime") OffsetDateTime endTime
    );
}
