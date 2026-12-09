package com.aster.pathology;

import java.math.BigDecimal;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import static com.aster.pathology.ApiModels.*;

@Component
@ConditionalOnProperty(name = "app.demo-data", havingValue = "true")
public class DemoData implements CommandLineRunner {
    private final TestRepository tests;
    private final PathologyService service;
    public DemoData(TestRepository tests, PathologyService service) { this.tests = tests; this.service = service; }

    @Override
    public void run(String... args) {
        if (tests.count() > 0) return;
        service.createTest(new CreateTest("Hemoglobin", "HB", "Whole blood", "12.0–17.5 g/dL", new BigDecimal("180.00")));
        service.createTest(new CreateTest("Fasting Blood Glucose", "FBG", "Plasma", "70–100 mg/dL", new BigDecimal("120.00")));
        service.createTest(new CreateTest("Thyroid Stimulating Hormone", "TSH", "Serum", "0.4–4.0 mIU/L", new BigDecimal("450.00")));
        service.createTest(new CreateTest("Serum Creatinine", "CREAT", "Serum", "0.6–1.3 mg/dL", new BigDecimal("220.00")));
        // Synthetic patients only. Seeding is opt-in and runs only on an empty catalogue.
        var test = service.tests("Hemoglobin").get(0);
        var order = service.createOrder(new CreateOrder("Demo Patient", "9000000000", test.id(), service.today()));
        service.complete(order.id(), new CompleteResult("14.2 g/dL", "Synthetic sample report for demonstration only."));
    }
}
