package com.aster.pathology;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.*;
import org.springframework.test.context.ActiveProfiles;
import static org.assertj.core.api.Assertions.assertThat;
import static com.aster.pathology.ApiModels.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class PathologyApiTest {
    @Autowired TestRestTemplate http;
    @Autowired OrderRepository orders;
    @Autowired TestRepository tests;
    @Autowired PathologyService service;

    @AfterEach void cleanDatabase() { orders.deleteAll(); tests.deleteAll(); }

    TestView createTest(String code) {
        var response = http.postForEntity("/api/tests", new CreateTest(" Hemoglobin ", code, " Whole blood ", "12–17 g/dL", new BigDecimal("180.50")), TestView.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(response.getHeaders().getLocation()).isNotNull();
        return response.getBody();
    }

    OrderView createOrder(Long testId, LocalDate date) {
        var response = http.postForEntity("/api/orders", new CreateOrder(" Demo Patient ", "+919876543210", testId, date), OrderView.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(response.getHeaders().getLocation()).isNotNull();
        return response.getBody();
    }

    @Test void getTestByIdReturnsCreatedResourceAndHandlesInvalidIds() {
        var created = http.postForEntity("/api/tests",
            new CreateTest("Hemoglobin", "HB", "Whole blood", "12–17 g/dL", new BigDecimal("180.50")), TestView.class);
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(created.getHeaders().getLocation()).isNotNull();
        var fetched = http.getForEntity(created.getHeaders().getLocation(), TestView.class);
        assertThat(fetched.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(fetched.getBody()).isEqualTo(created.getBody());
        var missing = http.getForEntity("/api/tests/999999999", Map.class);
        assertThat(missing.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(missing.getBody()).containsEntry("message", "Test was not found.");
        assertThat(http.getForEntity("/api/tests/invalid", Map.class).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test void fullWorkflowPersistsAndReturnsCompletedReport() {
        var test = createTest("hb");
        assertThat(test.code()).isEqualTo("HB");
        assertThat(test.name()).isEqualTo("Hemoglobin");
        var found = http.getForObject("/api/tests?search=hEmO", TestView[].class);
        assertThat(found).hasSize(1);
        assertThat(http.getForObject("/api/tests?search=notfound", TestView[].class)).isEmpty();

        var order = createOrder(test.id(), service.today());
        assertThat(order.orderNumber()).matches("LAB-\\d{8}-[a-f0-9]{32}");
        assertThat(order.patientName()).isEqualTo("Demo Patient");
        assertThat(order.status()).isEqualTo(LabOrder.Status.PENDING);
        assertThat(order.testId()).isEqualTo(test.id());
        var completed = http.exchange("/api/orders/" + order.id() + "/result", HttpMethod.PUT,
            new HttpEntity<>(new CompleteResult(" 14.2 g/dL ", " Sample satisfactory ")), OrderView.class);
        assertThat(completed.getStatusCode()).isEqualTo(HttpStatus.OK);
        var persisted = http.getForObject("/api/orders/" + order.id(), OrderView.class);
        assertThat(persisted.status()).isEqualTo(LabOrder.Status.COMPLETED);
        assertThat(persisted.resultValue()).isEqualTo("14.2 g/dL");
        assertThat(persisted.technicianNotes()).isEqualTo("Sample satisfactory");
        assertThat(persisted.completedAt()).isNotNull();
        assertThat(persisted.normalRange()).isEqualTo("12–17 g/dL");
        assertThat(persisted.price()).isEqualByComparingTo("180.50");
        assertThat(persisted.testId()).isEqualTo(test.id());
    }

    @Test void duplicateCodesAreRejectedAfterNormalization() {
        createTest("HB");
        var response = http.postForEntity("/api/tests", new CreateTest("Another", " hb ", "Blood", "normal", BigDecimal.ONE), Map.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(tests.count()).isEqualTo(1);
    }

    @Test void datesDefaultToTodayAndHistoryIsAccessible() {
        var test = createTest("HB");
        createOrder(test.id(), service.today());
        var yesterday = createOrder(test.id(), service.today().minusDays(1));
        assertThat(http.getForObject("/api/orders", OrderView[].class)).hasSize(1);
        var historical = http.getForObject("/api/orders?date=" + yesterday.orderDate(), OrderView[].class);
        assertThat(historical).hasSize(1);
        assertThat(historical[0].id()).isEqualTo(yesterday.id());
        assertThat(http.getForObject("/api/orders?all=true", OrderView[].class)).hasSize(2);
    }

    @Test void completedResultsCannotBeOverwritten() {
        var order = createOrder(createTest("HB").id(), service.today());
        String url = "/api/orders/" + order.id() + "/result";
        http.put(url, new CompleteResult("14", "Original"));
        var response = http.exchange(url, HttpMethod.PUT, new HttpEntity<>(new CompleteResult("99", "Overwrite")), Map.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(http.getForObject("/api/orders/" + order.id(), OrderView.class).resultValue()).isEqualTo("14");
    }

    @Test void concurrentCompletionOnlyAllowsOneWriter() throws Exception {
        var order = createOrder(createTest("HB").id(), service.today());
        var executor = Executors.newFixedThreadPool(2);
        try {
            Callable<HttpStatusCode> first = () -> http.exchange("/api/orders/" + order.id() + "/result", HttpMethod.PUT, new HttpEntity<>(new CompleteResult("14", "First")), Map.class).getStatusCode();
            var responses = executor.invokeAll(List.of(first, first));
            assertThat(responses.stream().map(future -> { try { return future.get().value(); } catch (Exception e) { throw new RuntimeException(e); } }).toList())
                .containsExactlyInAnyOrder(200, 409);
        } finally { executor.shutdownNow(); }
    }

    @Test void uniqueNumbersDoNotDependOnOrderCount() {
        var test = createTest("HB");
        var numbers = new HashSet<String>();
        for (int i = 0; i < 12; i++) numbers.add(createOrder(test.id(), service.today()).orderNumber());
        assertThat(numbers).hasSize(12);
    }

    @Test void validationRejectsBlankTextBadPhonesPricesAndMissingValues() {
        assertThat(http.postForEntity("/api/tests", Map.of("name", " ", "code", "!", "sampleType", " ", "normalRange", " ", "price", -1), Map.class).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(http.postForEntity("/api/tests", Map.of("name", "Hb", "code", "HB", "sampleType", "Blood", "normalRange", "normal", "price", "1.234"), Map.class).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        var test = createTest("HB");
        var invalidPhone = http.postForEntity("/api/orders", new CreateOrder("Patient", "abc", test.id(), service.today()), Map.class);
        assertThat(invalidPhone.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(invalidPhone.getBody()).containsKey("fieldErrors");
        assertThat(http.postForEntity("/api/orders", Map.of(), Map.class).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        var order = createOrder(test.id(), service.today());
        assertThat(http.exchange("/api/orders/" + order.id() + "/result", HttpMethod.PUT, new HttpEntity<>(new CompleteResult(" ", "")), Map.class).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(http.getForObject("/api/orders/" + order.id(), OrderView.class).status()).isEqualTo(LabOrder.Status.PENDING);
    }

    @Test void unknownIdsAndMalformedDatesReturnClearErrors() {
        assertThat(http.getForEntity("/api/orders/999999999", Map.class).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(http.postForEntity("/api/orders", new CreateOrder("Patient", "9000000000", 999999999L, service.today()), Map.class).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(http.getForEntity("/api/orders?date=invalid", Map.class).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(http.getForEntity("/api/orders/abc", Map.class).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }
}
