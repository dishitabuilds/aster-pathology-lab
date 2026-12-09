package com.aster.pathology;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "lab_orders")
public class LabOrder {
    public enum Status { PENDING, COMPLETED }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Version Long version;
    @Column(nullable = false, unique = true, length = 50) String orderNumber;
    @Column(nullable = false, length = 120) String patientName;
    @Column(nullable = false, length = 16) String phone;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "test_id", nullable = false) TestDefinition test;
    // Snapshot the selected test so a historical report keeps the ordered details.
    @Column(nullable = false, length = 120) String testName;
    @Column(nullable = false, length = 30) String testCode;
    @Column(nullable = false, length = 80) String sampleType;
    @Column(nullable = false, length = 200) String normalRange;
    @Column(nullable = false, precision = 12, scale = 2) BigDecimal price;
    @Column(nullable = false) LocalDate orderDate;
    @Enumerated(EnumType.STRING) @JdbcTypeCode(SqlTypes.VARCHAR) @Column(nullable = false, length = 20) Status status;
    @Column(length = 1000) String resultValue;
    @Column(length = 2000) String technicianNotes;
    @Column(nullable = false) Instant createdAt;
    Instant completedAt;

    protected LabOrder() {}

    LabOrder(ApiModels.CreateOrder input, TestDefinition test, String number, Instant now) {
        patientName = input.patientName(); phone = input.phone(); orderDate = input.orderDate();
        this.test = test; testName = test.name; testCode = test.code; sampleType = test.sampleType;
        normalRange = test.normalRange; price = test.price; orderNumber = number;
        createdAt = now; status = Status.PENDING;
    }

    void complete(ApiModels.CompleteResult input, Instant now) {
        resultValue = input.resultValue(); technicianNotes = input.technicianNotes();
        completedAt = now; status = Status.COMPLETED;
    }
}
