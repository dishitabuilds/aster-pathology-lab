import { Component, computed, inject, signal } from "@angular/core";
import { CurrencyPipe, DatePipe } from "@angular/common";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  catchError,
  distinctUntilChanged,
  finalize,
  map,
  of,
  switchMap,
  tap,
} from "rxjs";
import { Api, LabOrder, errorMessage } from "./api";

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe, DatePipe],
  template: `
    <div class="page-heading no-print">
      <div>
        <div class="eyebrow">THE FINAL STEP</div>
        <h1>Result entry<span class="heading-dot">.</span></h1>
        <p>Record a result. Complete the picture.</p>
      </div>
      <span class="section-tag">03 / RESULTS</span>
    </div>
    @if (error()) {
      <div class="alert error no-print" role="alert">
        {{ error() }}
        <button type="button" class="text-button" (click)="reload()">
          Reload orders
        </button>
      </div>
    }
    @if (notice()) {
      <div class="alert success no-print" role="status">{{ notice() }}</div>
    }
    <div class="results-layout">
      <section class="panel result-queue no-print">
        <div class="list-heading">
          <div>
            <h2>
              Order queue <span class="count">{{ orders().length }}</span>
            </h2>
            <p>Select an order to get started.</p>
          </div>
        </div>
        <div class="search-wrap">
          <span aria-hidden="true">⌕</span
          ><input
            aria-label="Find an order"
            placeholder="Patient or order number…"
            [value]="search()"
            (input)="search.set($any($event.target).value)"
          />
        </div>
        <div class="tabs" aria-label="Filter orders">
          <button
            type="button"
            [class.selected]="filter() === 'all'"
            [attr.aria-pressed]="filter() === 'all'"
            (click)="filter.set('all')"
          >
            All</button
          ><button
            type="button"
            [class.selected]="filter() === 'pending'"
            [attr.aria-pressed]="filter() === 'pending'"
            (click)="filter.set('pending')"
          >
            Pending</button
          ><button
            type="button"
            [class.selected]="filter() === 'completed'"
            [attr.aria-pressed]="filter() === 'completed'"
            (click)="filter.set('completed')"
          >
            Completed
          </button>
        </div>
        @if (loading()) {
          <div class="empty" role="status">Loading orders…</div>
        } @else if (!filtered().length) {
          <div class="empty compact">
            <span>◷</span>
            <h3>No matching orders</h3>
            <p>
              <a routerLink="/orders">Create an order</a> or change your
              filters.
            </p>
          </div>
        } @else {
          <div class="queue-items">
            @for (order of filtered(); track order.id) {
              <button
                type="button"
                class="queue-item"
                [class.selected]="selected()?.id === order.id"
                [attr.aria-pressed]="selected()?.id === order.id"
                (click)="choose(order.id)"
              >
                <div>
                  <strong>{{ order.patientName }}</strong
                  ><span
                    class="status-dot"
                    [class.done]="order.status === 'COMPLETED'"
                    [attr.aria-label]="order.status"
                  ></span>
                </div>
                <span>{{ order.testName }}</span
                ><small
                  >{{ order.orderDate | date: "dd MMM yyyy" }}
                  <span
                    >·
                    {{
                      order.status === "COMPLETED" ? "Completed" : "Pending"
                    }}</span
                  ></small
                >
              </button>
            }
          </div>
        }
      </section>
      <section class="panel result-content">
        @if (loadingSelection()) {
          <div class="empty" role="status">Opening order…</div>
        } @else if (selected(); as order) {
          @if (order.status === "PENDING") {
            <div class="list-heading">
              <div>
                <h2>Enter test result</h2>
                <p>Review the request before completing the result.</p>
              </div>
              <span class="badge">Pending</span>
            </div>
            <div class="patient-summary">
              <span class="patient-avatar large">{{
                order.patientName.slice(0, 1).toUpperCase()
              }}</span>
              <div>
                <h3>{{ order.patientName }}</h3>
                <p>
                  {{ order.phone }} <span class="subtle">·</span>
                  {{ order.orderDate | date: "dd MMM yyyy" }}
                </p>
                <small class="mono">{{ order.orderNumber }}</small>
              </div>
            </div>
            <div class="test-context">
              <div>
                <small>REQUESTED TEST</small
                ><strong>{{ order.testName }}</strong
                ><span>{{ order.testCode }} · {{ order.sampleType }}</span>
              </div>
              <div>
                <small>REFERENCE RANGE</small
                ><strong>{{ order.normalRange }}</strong
                ><span>{{
                  order.price | currency: "INR" : "symbol" : "1.2-2"
                }}</span>
              </div>
            </div>
            <form
              class="result-form"
              [formGroup]="form"
              (ngSubmit)="complete()"
            >
              <label for="result-value">Test result value <span>*</span></label
              ><input
                id="result-value"
                formControlName="resultValue"
                placeholder="Enter result with units, e.g. 14.2 g/dL"
                maxlength="1000"
                [attr.aria-invalid]="invalid('resultValue')"
              /><small class="field-error" [hidden]="!invalid('resultValue')"
                >Enter a result value.</small
              ><label for="technician-notes"
                >Technician notes <span class="optional">optional</span></label
              ><textarea
                id="technician-notes"
                formControlName="technicianNotes"
                rows="4"
                maxlength="2000"
                placeholder="Add any observations about the sample or test…"
              ></textarea>
              <p class="completion-note">
                <span>ⓘ</span> Completing this result saves the report and locks
                it for viewing.
              </p>
              <button
                class="button primary"
                type="submit"
                [disabled]="saving()"
              >
                {{ saving() ? "Saving result…" : "✓ Save & mark completed" }}
              </button>
            </form>
          } @else {
            <div class="list-heading no-print">
              <div>
                <h2>Completed result</h2>
                <p>Saved and ready to share.</p>
              </div>
              <button type="button" class="button" (click)="print()">
                ↗ Print / Save PDF
              </button>
            </div>
            <article class="report" id="lab-report">
              <div class="report-brand">
                <div>
                  <span class="report-logo">✚</span
                  ><strong>Aster<span>PATHOLOGY</span></strong>
                </div>
                <span class="report-label">LABORATORY<br />TEST REPORT</span>
              </div>
              <div class="report-rule"></div>
              <p class="report-order" role="note">
                <strong>Demonstration only — not for clinical use.</strong>
                Use synthetic patient data only.
              </p>
              <div class="report-patient">
                <div>
                  <small>PATIENT</small>
                  <h2>{{ order.patientName }}</h2>
                  <p>{{ order.phone }}</p>
                </div>
                <div class="align-right">
                  <span class="badge completed">✓ Completed</span>
                  <p>Order date: {{ order.orderDate | date: "dd MMM yyyy" }}</p>
                </div>
              </div>
              <div class="report-order">
                <small>ORDER NUMBER</small
                ><span class="mono">{{ order.orderNumber }}</span>
              </div>
              <div class="report-test">
                <div>
                  <small>TEST NAME</small>
                  <h3>{{ order.testName }}</h3>
                  <p>{{ order.testCode }} · {{ order.sampleType }}</p>
                </div>
                <div>
                  <small>RESULT</small><strong>{{ order.resultValue }}</strong>
                </div>
                <div>
                  <small>REFERENCE RANGE</small
                  ><span>{{ order.normalRange }}</span>
                </div>
              </div>
              <div class="report-notes">
                <small>TECHNICIAN NOTES</small>
                <p>
                  {{ order.technicianNotes || "No additional notes recorded." }}
                </p>
              </div>
              <div class="report-bottom">
                <span
                  >Completed
                  {{ order.completedAt | date: "dd MMM yyyy, h:mm a" }}</span
                ><span>End of report</span>
              </div>
            </article>
            <p class="report-help no-print">
              Use “Print / Save PDF” and choose “Save as PDF” in your browser.
            </p>
          }
        } @else {
          <div class="empty result-placeholder">
            <span>◷</span>
            <div class="eyebrow">READY WHEN YOU ARE</div>
            <h2>Every result starts with an order.</h2>
            <p>
              Select a patient from the queue to enter a result<br />or view
              their completed report.
            </p>
            <a class="button" routerLink="/orders">Go to test orders ↗</a>
          </div>
        }
      </section>
    </div>
  `,
})
export class ResultsPage {
  private api = inject(Api);
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  orders = signal<LabOrder[]>([]);
  selected = signal<LabOrder | null>(null);
  search = signal("");
  filter = signal<"all" | "pending" | "completed">("all");
  loading = signal(true);
  loadingSelection = signal(false);
  saving = signal(false);
  error = signal("");
  notice = signal("");
  form = this.fb.nonNullable.group({
    resultValue: [
      "",
      [
        Validators.required,
        Validators.pattern(/.*\S.*/),
        Validators.maxLength(1000),
      ],
    ],
    technicianNotes: ["", Validators.maxLength(2000)],
  });
  filtered = computed(() =>
    this.orders().filter(
      (order) =>
        (this.filter() === "all" ||
          order.status.toLowerCase() === this.filter()) &&
        `${order.patientName} ${order.orderNumber}`
          .toLowerCase()
          .includes(this.search().toLowerCase().trim()),
    ),
  );
  constructor() {
    this.loadList();
    this.route.queryParamMap
      .pipe(
        map((params) => params.get("order")),
        distinctUntilChanged(),
        tap(() => {
          this.selected.set(null);
          this.form.reset();
          this.notice.set("");
          this.error.set("");
          this.loadingSelection.set(true);
        }),
        switchMap((id) => {
          if (!id) return of(null);
          if (!/^[1-9]\d*$/.test(id)) {
            this.error.set(
              "Invalid order number in the link. Select an order from the queue.",
            );
            return of(null);
          }
          return this.api.order(Number(id)).pipe(
            catchError((e) => {
              this.error.set(errorMessage(e));
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((order) => {
        this.selected.set(order);
        this.loadingSelection.set(false);
      });
  }
  invalid(name: keyof typeof this.form.controls) {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }
  loadList() {
    this.loading.set(true);
    this.api
      .orders(undefined, true)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (value) => this.orders.set(value),
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
  choose(id: number) {
    if (!this.saving())
      void this.router.navigate([], {
        queryParams: { order: id },
        relativeTo: this.route,
      });
  }
  reload() {
    this.error.set("");
    this.loadList();
    const id = this.selected()?.id;
    if (id)
      this.api
        .order(id)
        .subscribe({
          next: (order) => this.selected.set(order),
          error: (e) => this.error.set(errorMessage(e)),
        });
  }
  complete() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const order = this.selected();
    if (!order || order.status === "COMPLETED") return;
    this.saving.set(true);
    this.error.set("");
    this.notice.set("");
    this.api
      .complete(order.id, this.form.getRawValue())
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (saved) => {
          this.selected.set(saved);
          this.orders.update((list) =>
            list.map((item) => (item.id === saved.id ? saved : item)),
          );
          this.notice.set(
            `Result completed for ${saved.patientName}. The report is ready.`,
          );
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
  print() {
    window.print();
  }
}
