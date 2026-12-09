package com.aster.pathology;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "test_definitions")
public class TestDefinition {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    @Column(nullable = false, length = 120) String name;
    @Column(nullable = false, unique = true, length = 30) String code;
    @Column(nullable = false, length = 80) String sampleType;
    @Column(nullable = false, length = 200) String normalRange;
    @Column(nullable = false, precision = 12, scale = 2) BigDecimal price;

    protected TestDefinition() {}

    public Long getId() { return id; }

    TestDefinition(ApiModels.CreateTest input) {
        name = input.name(); code = input.code(); sampleType = input.sampleType();
        normalRange = input.normalRange(); price = input.price();
    }
}
