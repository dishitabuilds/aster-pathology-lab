package com.aster.pathology;

import jakarta.validation.Valid;
import java.net.URI;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import static com.aster.pathology.ApiModels.*;

@RestController
@RequestMapping("/api")
public class PathologyController {
    private final PathologyService service;
    public PathologyController(PathologyService service) { this.service = service; }

    @GetMapping("/health")
    Map<String, Object> health() { return Map.of("status", "UP", "today", service.today()); }

    @GetMapping("/tests")
    List<TestView> tests(@RequestParam(defaultValue = "") String search) { return service.tests(search); }

    @GetMapping("/tests/{id}")
    TestView test(@PathVariable Long id) { return service.test(id); }

    @PostMapping("/tests")
    ResponseEntity<TestView> createTest(@Valid @RequestBody CreateTest input) {
        TestView test = service.createTest(input);
        return ResponseEntity.created(URI.create("/api/tests/" + test.id())).body(test);
    }

    @GetMapping("/orders")
    List<OrderView> orders(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                          @RequestParam(defaultValue = "false") boolean all) { return service.orders(date, all); }

    @GetMapping("/orders/{id}")
    OrderView order(@PathVariable Long id) { return service.order(id); }

    @PostMapping("/orders")
    ResponseEntity<OrderView> createOrder(@Valid @RequestBody CreateOrder input) {
        OrderView order = service.createOrder(input);
        return ResponseEntity.created(URI.create("/api/orders/" + order.id())).body(order);
    }

    @PutMapping("/orders/{id}/result")
    OrderView completeResult(@PathVariable Long id, @Valid @RequestBody CompleteResult input) { return service.complete(id, input); }
}
