package pl.bartosz.evcharging.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.server.ResponseStatusException;
import pl.bartosz.evcharging.dto.ReservationResponse;
import pl.bartosz.evcharging.exception.GlobalExceptionHandler;
import pl.bartosz.evcharging.model.Charger;
import pl.bartosz.evcharging.repository.ChargerRepository;
import pl.bartosz.evcharging.service.ChargingOptimizerService;
import pl.bartosz.evcharging.service.EnergyMixService;
import pl.bartosz.evcharging.service.ReservationService;

import java.time.OffsetDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class EvChargingControllerTest {

    @Mock
    private ChargerRepository chargerRepository;

    @Mock
    private ReservationService reservationService;

    @Mock
    private EnergyMixService energyMixService;

    @Mock
    private ChargingOptimizerService optimizerService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        EvChargingController controller = new EvChargingController(
                chargerRepository, reservationService, energyMixService, optimizerService
        );
        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void shouldReturnChargers() throws Exception {
        when(chargerRepository.findAll()).thenReturn(List.of(
                Charger.builder().id(1L).name("Charger A1").location("Krakow").maxPowerKw(22).build()
        ));

        mockMvc.perform(get("/api/chargers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].name").value("Charger A1"));
    }

    @Test
    void shouldReturn400ForNonIntegerHoursParameter() throws Exception {
        mockMvc.perform(get("/api/optimal-window").param("hours", "2.5"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.path").value("/api/optimal-window"));
    }

    @Test
    void shouldReturn503WhenExternalApiIsUnavailable() throws Exception {
        when(energyMixService.getThreeDaysAverageMix())
                .thenThrow(new ResourceAccessException("Connection timed out"));

        mockMvc.perform(get("/api/energy-mix"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.status").value(503))
                .andExpect(jsonPath("$.path").value("/api/energy-mix"));
    }

    @Test
    void shouldCreateReservationAndReturn201() throws Exception {
        ReservationResponse created = new ReservationResponse(
                1L, 1L, "Charger A1", "Krakow", 22,
                OffsetDateTime.parse("2026-12-20T10:00:00Z"),
                OffsetDateTime.parse("2026-12-20T12:00:00Z"),
                OffsetDateTime.parse("2026-12-18T17:00:00Z")
        );
        when(reservationService.createReservation(any())).thenReturn(created);

        mockMvc.perform(post("/api/reservations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "chargerId": 1,
                                  "startTime": "2026-12-20T10:00:00Z",
                                  "endTime": "2026-12-20T12:00:00Z"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.chargerName").value("Charger A1"));
    }

    @Test
    void shouldReturn400WhenRequiredFieldMissing() throws Exception {
        mockMvc.perform(post("/api/reservations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "startTime": "2026-12-20T10:00:00Z",
                                  "endTime": "2026-12-20T12:00:00Z"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void shouldReturn409OnOverlappingReservation() throws Exception {
        when(reservationService.createReservation(any()))
                .thenThrow(new ResponseStatusException(HttpStatus.CONFLICT, "Termin zajęty."));

        mockMvc.perform(post("/api/reservations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "chargerId": 1,
                                  "startTime": "2026-12-20T10:00:00Z",
                                  "endTime": "2026-12-20T12:00:00Z"
                                }
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value("Termin zajęty."));
    }

    @Test
    void shouldDeleteReservationAndReturn204() throws Exception {
        mockMvc.perform(delete("/api/reservations/1"))
                .andExpect(status().isNoContent());
    }
}
