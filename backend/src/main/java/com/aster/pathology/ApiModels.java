package com.aster.pathology;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Locale;

public final class ApiModels {
    private ApiModels() {}
    static String clean(String value) { return value == null ? null : value.trim(); }

    public record CreateTest(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Pattern(regexp = "[A-Z0-9_-]{2,30}", message = "Use 2–30 letters, numbers, hyphens or underscores") String code,
        @NotBlank @Size(max = 80) String sampleType,
        @NotBlank @Size(max = 200) String normalRange,
        @NotNull @DecimalMin("0.00") @DecimalMax("99999999.99") @Digits(integer = 8, fraction = 2) BigDecimal price
    ) {
        public CreateTest {
            name = clean(name); code = code == null ? null : code.trim().toUpperCase(Locale.ROOT);
            sampleType = clean(sampleType); normalRange = clean(normalRange);
        }
    }

    public record CreateOrder(
        @NotBlank @Size(max = 120) String patientName,
        @NotBlank @Pattern(regexp = "\\+?[0-9]{7,15}", message = "Enter 7–15 digits with an optional leading +") String phone,
        @NotNull @Positive Long testId,
        @NotNull LocalDate orderDate
    ) {
        public CreateOrder { patientName = clean(patientName); phone = clean(phone); }
    }

    public record CompleteResult(
        @NotBlank @Size(max = 1000) String resultValue,
        @Size(max = 2000) String technicianNotes
    ) {
        public CompleteResult { resultValue = clean(resultValue); technicianNotes = clean(technicianNotes); }
    }

    public record TestView(Long id, String name, String code, String sampleType, String normalRange, BigDecimal price) {
        static TestView from(TestDefinition test) {
            return new TestView(test.id, test.name, test.code, test.sampleType, test.normalRange, test.price);
        }
    }

    public record OrderView(Long id, String orderNumber, String patientName, String phone, Long testId,
        String testName, String testCode, String sampleType, String normalRange, BigDecimal price,
        LocalDate orderDate, LabOrder.Status status, String resultValue, String technicianNotes,
        Instant createdAt, Instant completedAt) {
        static OrderView from(LabOrder order) {
            return new OrderView(order.id, order.orderNumber, order.patientName, order.phone, order.test.getId(),
                order.testName, order.testCode, order.sampleType, order.normalRange, order.price,
                order.orderDate, order.status, order.resultValue, order.technicianNotes, order.createdAt, order.completedAt);
        }
    }
}
