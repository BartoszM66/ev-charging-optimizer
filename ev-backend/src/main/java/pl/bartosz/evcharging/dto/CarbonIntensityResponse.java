package pl.bartosz.evcharging.dto;

import java.util.List;

public record CarbonIntensityResponse(List<IntensityData> data) {

    public record IntensityData(
            String from,
            String to,
            List<GenerationMix> generationmix
    ) {}

    public record GenerationMix(
            String fuel,
            double perc
    ) {}
}
