package com.aster.pathology;

import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static com.aster.pathology.ApiModels.*;

@Service
@Transactional(readOnly = true)
public class PathologyService {
    private final TestRepository tests;
    private final OrderRepository orders;
    private final Clock clock;

    public PathologyService(TestRepository tests, OrderRepository orders, Clock clock) {
        this.tests = tests; this.orders = orders; this.clock = clock;
    }

    public LocalDate today() { return LocalDate.now(clock); }

    public List<TestView> tests(String search) {
        return tests.findByNameContainingIgnoreCaseOrderByNameAsc(search.trim()).stream().map(TestView::from).toList();
    }

    public TestView test(Long id) {
        return TestView.from(tests.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Test was not found.")));
    }

    @Transactional
    public TestView createTest(CreateTest input) {
        if (tests.existsByCode(input.code())) throw new ResponseStatusException(HttpStatus.CONFLICT, "A test with this code already exists.");
        return TestView.from(tests.saveAndFlush(new TestDefinition(input)));
    }

    public List<OrderView> orders(LocalDate date, boolean all) {
        return (all ? orders.findAllByOrderByCreatedAtDescIdDesc() : orders.findByOrderDateOrderByCreatedAtDescIdDesc(date == null ? today() : date))
            .stream().map(OrderView::from).toList();
    }

    public OrderView order(Long id) { return OrderView.from(findOrder(id)); }

    @Transactional
    public OrderView createOrder(CreateOrder input) {
        TestDefinition test = tests.findById(input.testId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Selected test was not found."));
        // UUID is generated independently of list size; the database also enforces uniqueness.
        String number = "LAB-" + input.orderDate().format(DateTimeFormatter.BASIC_ISO_DATE) + "-" + UUID.randomUUID().toString().replace("-", "");
        return OrderView.from(orders.saveAndFlush(new LabOrder(input, test, number, clock.instant())));
    }

    @Transactional
    public OrderView complete(Long id, CompleteResult input) {
        LabOrder order = findOrder(id);
        if (order.status == LabOrder.Status.COMPLETED) throw new ResponseStatusException(HttpStatus.CONFLICT, "This result is already completed and cannot be overwritten.");
        order.complete(input, clock.instant());
        return OrderView.from(orders.saveAndFlush(order));
    }

    private LabOrder findOrder(Long id) {
        return orders.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order was not found."));
    }
}
