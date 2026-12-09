import { Component, computed, inject, signal } from "@angular/core";
import { CurrencyPipe } from "@angular/common";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { finalize } from "rxjs";
import { Api, LabTest, errorMessage } from "./api";

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, CurrencyPipe],
  template: `
    <div class="page-heading">
      <div>
        <div class="eyebrow">YOUR TEST CATALOGUE</div>
        <h1>Test master<span class="heading-dot">.</span></h1>
        <p>Set up the tests that keep your lab moving.</p>
      </div>
      <span class="section-tag">01 / SETUP</span>
    </div>
    @if (error()) {
      <div class="alert error" role="alert">
        {{ error() }}
        <button type="button" class="text-button" (click)="load()">
          Retry loading
        </button>
      </div>
    }
    @if (notice()) {
      <div class="alert success" role="status">{{ notice() }}</div>
    }
    <div class="stats">
      <div class="stat">
        <span class="stat-icon mint">⊞</span>
        <div>
          <small>Tests in catalogue</small><strong>{{ tests().length }}</strong>
        </div>
      </div>
      <div class="stat">
        <span class="stat-icon lavender">◉</span>
        <div>
          <small>Sample types</small><strong>{{ sampleCount() }}</strong>
        </div>
      </div>
      <div class="stat stat-note">
        <span class="stat-icon peach">✧</span>
        <div>
          <strong>Start with the essentials</strong
          ><small>Each test needs a unique code.</small>
        </div>
      </div>
    </div>
    <div class="split-layout">
      <section class="panel form-panel">
        <div class="panel-heading">
          <span class="panel-icon">＋</span>
          <div>
            <h2>Add a test</h2>
            <p>Define the test and its reference details.</p>
          </div>
        </div>
        <form [formGroup]="form" (ngSubmit)="save()">
          <label for="test-name">Test name <span>*</span></label
          ><input
            id="test-name"
            formControlName="name"
            placeholder="e.g. Hemoglobin"
            maxlength="120"
            [attr.aria-invalid]="invalid('name')"
          /><small class="field-error" [hidden]="!invalid('name')"
            >Enter a test name.</small
          >
          <div class="form-row">
            <div>
              <label for="test-code">Test code <span>*</span></label
              ><input
                id="test-code"
                class="uppercase"
                formControlName="code"
                placeholder="e.g. HB"
                maxlength="30"
                [attr.aria-invalid]="invalid('code')"
              /><small class="field-error" [hidden]="!invalid('code')"
                >Use 2–30 letters, digits, _ or -.</small
              >
            </div>
            <div>
              <label for="test-price">Price (₹) <span>*</span></label
              ><input
                id="test-price"
                type="number"
                formControlName="price"
                placeholder="0.00"
                min="0"
                max="99999999.99"
                step="0.01"
                [attr.aria-invalid]="invalid('price')"
              /><small class="field-error" [hidden]="!invalid('price')"
                >Enter a valid non-negative price.</small
              >
            </div>
          </div>
          <label for="sample-type">Sample type <span>*</span></label
          ><input
            id="sample-type"
            formControlName="sampleType"
            placeholder="e.g. Whole blood, Serum, Urine"
            maxlength="80"
            [attr.aria-invalid]="invalid('sampleType')"
          /><small class="field-error" [hidden]="!invalid('sampleType')"
            >Enter a sample type.</small
          >
          <label for="normal-range">Normal range <span>*</span></label
          ><input
            id="normal-range"
            formControlName="normalRange"
            placeholder="e.g. 12.0–17.5 g/dL"
            maxlength="200"
            [attr.aria-invalid]="invalid('normalRange')"
          /><small class="field-error" [hidden]="!invalid('normalRange')"
            >Enter a reference range with units.</small
          >
          <p class="form-hint">
            Include units in the normal range for a clear report.
          </p>
          <button
            class="button primary full"
            type="submit"
            [disabled]="saving()"
          >
            {{ saving() ? "Adding test…" : "＋ Add test to catalogue" }}
          </button>
        </form>
      </section>
      <section class="panel list-panel">
        <div class="list-heading">
          <div>
            <h2>
              Test catalogue <span class="count">{{ filtered().length }}</span>
            </h2>
            <p>Your available pathology tests.</p>
          </div>
        </div>
        <div class="search-wrap">
          <span aria-hidden="true">⌕</span
          ><input
            aria-label="Search tests by name"
            placeholder="Search tests by name…"
            [value]="search()"
            (input)="search.set($any($event.target).value)"
          />
        </div>
        @if (loading()) {
          <div class="empty" role="status">Loading your catalogue…</div>
        } @else if (!filtered().length) {
          <div class="empty">
            <span>⊞</span>
            <h3>
              {{
                search() ? "No matching tests" : "Your catalogue starts here"
              }}
            </h3>
            <p>
              {{
                search()
                  ? "Try another test name."
                  : "Add your first pathology test using the form."
              }}
            </p>
          </div>
        } @else {
          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>TEST / CODE</th>
                  <th>SAMPLE & RANGE</th>
                  <th class="align-right">PRICE</th>
                </tr>
              </thead>
              <tbody>
                @for (test of filtered(); track test.id) {
                  <tr>
                    <td>
                      <strong>{{ test.name }}</strong
                      ><small class="mono">{{ test.code }}</small>
                    </td>
                    <td>
                      <span>{{ test.sampleType }}</span
                      ><small>{{ test.normalRange }}</small>
                    </td>
                    <td class="align-right price">
                      {{ test.price | currency: "INR" : "symbol" : "1.2-2" }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
        <div class="panel-footer">
          {{ filtered().length }}
          {{ filtered().length === 1 ? "test" : "tests" }} in view
          <span>Ready for new orders</span>
        </div>
      </section>
    </div>
  `,
})
export class TestsPage {
  private api = inject(Api);
  private fb = inject(FormBuilder);
  tests = signal<LabTest[]>([]);
  search = signal("");
  loading = signal(true);
  saving = signal(false);
  error = signal("");
  notice = signal("");
  filtered = computed(() =>
    this.tests().filter((test) =>
      test.name.toLowerCase().includes(this.search().toLowerCase().trim()),
    ),
  );
  sampleCount = computed(
    () =>
      new Set(this.tests().map((test) => test.sampleType.toLowerCase())).size,
  );
  form = this.fb.nonNullable.group({
    name: [
      "",
      [
        Validators.required,
        Validators.pattern(/.*\S.*/),
        Validators.maxLength(120),
      ],
    ],
    code: [
      "",
      [Validators.required, Validators.pattern(/^[a-zA-Z0-9_-]{2,30}$/)],
    ],
    sampleType: [
      "",
      [
        Validators.required,
        Validators.pattern(/.*\S.*/),
        Validators.maxLength(80),
      ],
    ],
    normalRange: [
      "",
      [
        Validators.required,
        Validators.pattern(/.*\S.*/),
        Validators.maxLength(200),
      ],
    ],
    price: [
      0,
      [
        Validators.required,
        Validators.min(0),
        Validators.max(99999999.99),
        Validators.pattern(/^\d+(\.\d{1,2})?$/),
      ],
    ],
  });
  constructor() {
    this.load();
  }
  invalid(name: keyof typeof this.form.controls) {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }
  load() {
    this.loading.set(true);
    this.error.set("");
    this.api
      .tests()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (value) => this.tests.set(value),
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set("");
    this.notice.set("");
    this.api
      .createTest(this.form.getRawValue())
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (test) => {
          this.tests.update((list) =>
            [...list, test].sort((a, b) => a.name.localeCompare(b.name)),
          );
          this.form.reset();
          this.notice.set(`${test.name} added to the catalogue.`);
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
}
