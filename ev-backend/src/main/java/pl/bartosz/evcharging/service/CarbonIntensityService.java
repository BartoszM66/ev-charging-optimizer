package pl.bartosz.evcharging.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import pl.bartosz.evcharging.dto.CarbonIntensityResponse;

import java.net.URI;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;

@Service
public class CarbonIntensityService {

    private final RestClient restClient;
    private final String baseUrl;
    private static final DateTimeFormatter ISO_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm'Z'");

    public CarbonIntensityService(@Value("${carbon-intensity.base-url}") String baseUrl) {
        this.baseUrl = baseUrl;
        this.restClient = RestClient.create();
    }

    public CarbonIntensityResponse fetchEnergyMix(OffsetDateTime from, OffsetDateTime to) {
        String fromStr = from.withOffsetSameInstant(ZoneOffset.UTC).format(ISO_FORMATTER);
        String toStr = to.withOffsetSameInstant(ZoneOffset.UTC).format(ISO_FORMATTER);

        URI uri = URI.create(String.format("%s/generation/%s/%s", baseUrl, fromStr, toStr));

        return restClient.get()
                .uri(uri)
                .retrieve()
                .body(CarbonIntensityResponse.class);
    }
}
