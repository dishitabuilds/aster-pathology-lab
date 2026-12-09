# Functional and code walkthrough

## Functional flow

1. **Test master** stores catalogue definitions. A test code is trimmed, uppercased and unique. Required text fields cannot contain only whitespace; price must be non-negative with at most two decimal places.
2. **Test orders** selects an existing test and captures patient name, phone and order date. The backend generates the order number and sets status to `PENDING`. Today's list uses the configured lab timezone. Historical dates remain accessible.
3. **Result entry** loads an order by ID, records the result and optional notes, then changes status to `COMPLETED` in one transaction. Reopening the order returns the persisted result. A second completion returns HTTP 409.
4. **Report** presents the recorded patient and test details, reference range, result, notes and completion time. Browser printing provides PDF output.

## Code flow

```text
Angular page + reactive form
  -> Api service (HttpClient, /api)
    -> PathologyController (HTTP mapping + @Valid request DTO)
      -> PathologyService (business rules + transaction)
        -> Spring Data repository
          -> JPA entity -> MySQL
    <- response record DTO <- stored data
  <- signals update the screen
```

| Location | Responsibility |
| --- | --- |
| `frontend/src/app/tests.page.ts` | Catalogue form, listing and client-side name search |
| `frontend/src/app/orders.page.ts` | Order creation, selected-test preview, date filtering |
| `frontend/src/app/results.page.ts` | Order queue, deep link, completion form and printable report |
| `frontend/src/app/api.ts` | Typed API calls and readable request errors |
| `backend/.../PathologyController.java` | Minimal REST endpoints |
| `backend/.../ApiModels.java` | Validated request records and response records; trim/normalize input |
| `backend/.../PathologyService.java` | Order numbers, test lookup, snapshots and completion rules |
| `backend/.../TestDefinition.java` | Catalogue entity |
| `backend/.../LabOrder.java` | Order/result entity and optimistic version |
| `backend/.../ApiExceptionHandler.java` | HTTP 400, 404 and 409 responses without exposing SQL errors |
| `backend/src/main/resources/db/migration` | Versioned database schema |

The backend package is `com.aster.pathology`. The small package layout keeps this assignment easy to navigate. Response DTOs avoid serializing lazy entity relationships or exposing database internals.

## Data model and tradeoffs

- `test_definitions` has a one-to-many relationship with `lab_orders` via `test_id`.
- An order stores patient details, test snapshots, order date, status, result, notes and timestamps. The result lives on the order because the scope is one result per order.
- A database-generated numeric ID identifies API resources. A separate `LAB-YYYYMMDD-<UUID>` is the unique human-visible order reference. It does not depend on row count and remains safe under concurrent creation.
- `@Transactional` ensures completion is atomic. `@Version` prevents lost updates when two requests complete the same order. The database also checks that completed orders contain a result and completion timestamp.
- `BigDecimal` and `DECIMAL(12,2)` avoid floating-point price errors.
- Phone numbers remain strings to preserve leading zeroes and international prefixes. Validation accepts 7–15 digits and an optional leading `+`.
- Catalogue search is available in the API; the small UI catalogue filters its already-loaded list. Larger deployments would need pagination and server-side filtering throughout.
- Completed results are read-only. An audited correction/amendment workflow would be a separate feature.
- Demo data is explicitly opt-in and contains synthetic details only. This is an assessment application, not a clinical system.

## Example requests

`POST /api/tests`

```json
{"name":"Hemoglobin","code":"HB","sampleType":"Whole blood","normalRange":"12–17 g/dL","price":180.00}
```

`POST /api/orders` (replace `testId` with the returned test ID and choose your order date)

```json
{"patientName":"Demo Patient","phone":"9000000000","testId":1,"orderDate":"2026-12-09"}
```

`PUT /api/orders/1/result`

```json
{"resultValue":"14.2 g/dL","technicianNotes":"Synthetic demonstration report. Sample satisfactory."}
```

The create endpoints return HTTP 201 and a Location header. Invalid fields return 400 with a `fieldErrors` map, unknown resources return 404, and duplicate codes or repeated/concurrent completion return 409.
