package pl.bartosz.evcharging.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import pl.bartosz.evcharging.dto.DailyEnergyMixResponse;
import pl.bartosz.evcharging.dto.OptimalWindowResponse;
import pl.bartosz.evcharging.dto.ReservationRequest;
import pl.bartosz.evcharging.dto.ReservationResponse;
import pl.bartosz.evcharging.model.Charger;
import pl.bartosz.evcharging.repository.ChargerRepository;
import pl.bartosz.evcharging.service.ChargingOptimizerService;
import pl.bartosz.evcharging.service.EnergyMixService;
import pl.bartosz.evcharging.service.ReservationService;

import java.util.List;

@RestController
@RequestMapping("/api")
public class EvChargingController {

    private final ChargerRepository chargerRepository;
    private final ReservationService reservationService;
    private final EnergyMixService energyMixService;
    private final ChargingOptimizerService optimizerService;

    public EvChargingController(
            ChargerRepository chargerRepository,
            ReservationService reservationService,
            EnergyMixService energyMixService,
            ChargingOptimizerService optimizerService
    ) {
        this.chargerRepository = chargerRepository;
        this.reservationService = reservationService;
        this.energyMixService = energyMixService;
        this.optimizerService = optimizerService;
    }

    @GetMapping("/chargers")
    public List<Charger> getAllChargers() {
        return chargerRepository.findAll();
    }

    @GetMapping("/reservations")
    public List<ReservationResponse> getAllReservations() {
        return reservationService.getAllReservations();
    }

    @GetMapping("/chargers/{chargerId}/reservations")
    public List<ReservationResponse> getReservationsForCharger(@PathVariable Long chargerId) {
        return reservationService.getReservationsForCharger(chargerId);
    }

    @PostMapping("/reservations")
    public ResponseEntity<ReservationResponse> createReservation(@Valid @RequestBody ReservationRequest request) {
        ReservationResponse created = reservationService.createReservation(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @DeleteMapping("/reservations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancelReservation(@PathVariable Long id) {
        reservationService.cancelReservation(id);
    }

    @GetMapping("/energy-mix")
    public List<DailyEnergyMixResponse> getEnergyMix() {
        return energyMixService.getThreeDaysAverageMix();
    }

    @GetMapping("/optimal-window")
    public OptimalWindowResponse getOptimalWindow(@RequestParam(defaultValue = "2") int hours) {
        return optimizerService.findOptimalWindow(hours);
    }
}
