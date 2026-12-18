package pl.bartosz.evcharging.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "chargers")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Charger {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 100)
    private String name;

    @Column(nullable = false)
    private String location;

    @Column(name = "max_power_kw", nullable = false)
    private int maxPowerKw;
}
