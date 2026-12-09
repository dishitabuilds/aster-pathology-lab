import { Component, computed, inject, signal } from "@angular/core";
import { CurrencyPipe, DatePipe } from "@angular/common";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { finalize, forkJoin } from "rxjs";
import { Api, LabOrder, LabTest, errorMessage } from "./api";

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe, DatePipe],
  template: `
    <div class="page-heading">
      <div>
        <div class="eyebrow">FROM REQUEST TO RESULT</div>
        <h1>Test orders<span class="heading-dot">.</span></h1>
        <p>A clear view of your lab requests, all in one place.</p>
      </div>
      <span class="section-tag">02 / LAB REQUESTS</span>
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
        <span class="stat-icon mint">▤</span>
        <div>
          <small>{{
            filterDate() ? "Orders on selected date" : "All orders"
          }}</small
          ><strong>{{ orders().length }}</strong>
        </div>
      </div>
      <div class="stat">
        <span class="stat-icon peach">◷</span>
        <div>
          <small>Awaiting results</small><strong>{{ pending() }}</strong>
        </div>
      </div>
      <div class="stat">
        <span class="stat-icon lavender">✓</span>
        <div>
          <small>Completed</small><strong>{{ completed() }}</strong>
        </div>
      </div>
    </div>
    <div class="split-layout">
      <section class="panel form-panel">
        <div class="panel-heading">
          <span class="panel-icon">＋</span>
          <div>
            <h2>New test order</h2>
            <p>A few details. A new lab request.</p>
          </div>
        </div>
        @if (!loading() && !tests().length) {
          <div class="inline-note">
            Add a test in <a routerLink="/tests">Test master</a> before creating
            an order.
          </div>
        }
        <form [formGroup]="form" (ngSubmit)="save()">
          <label for="patient-name">Patient name <span>*</span></label
          ><input
            id="patient-name"
            formControlName="patientName"
            placeholder="Enter full name"
            maxlength="120"
            autocomplete="name"
            [attr.aria-invalid]="invalid('patientName')"
          /><small class="field-error" [hidden]="!invalid('patientName')"
            >Enter the patient's name.</small
          >
          <label for="patient-phone">Phone number <span>*</span></label
          ><input
            id="patient-phone"
            type="tel"
            formControlName="phone"
            placeholder="e.g. 9876543210"
            maxlength="16"
            autocomplete="tel"
            [attr.aria-invalid]="invalid('phone')"
          /><small class="field-error" [hidden]="!invalid('phone')"
            >Use 7–15 digits, optionally starting with +.</small
          >
          <label for="selected-test">Select test <span>*</span></label
          ><select
            id="selected-test"
            formControlName="testId"
            [attr.aria-invalid]="invalid('testId')"
          >
            <option [ngValue]="0" disabled>Choose a pathology test</option>
            @for (test of tests(); track test.id) {
              <option [ngValue]="test.id">
                {{ test.name }} · {{ test.code }}
              </option>
            }</select
          ><small class="field-error" [hidden]="!invalid('testId')"
            >Choose a test from the catalogue.</small
          >
          @if (selectedTest(); as test) {
            <div class="test-preview">
              <span
                >{{ test.sampleType
                }}<small>{{ test.normalRange }}</small></span
              ><strong>{{
                test.price | currency: "INR" : "symbol" : "1.2-2"
              }}</strong>
            </div>
          }
          <label for="order-date">Order date <span>*</span></label
          ><input
            id="order-date"
            type="date"
            formControlName="orderDate"
            [attr.aria-invalid]="invalid('orderDate')"
          /><small class="field-error" [hidden]="!invalid('orderDate')"
            >Choose an order date.</small
          >
          <p class="form-hint">
            A unique order number is assigned automatically.
          </p>
          <button
            class="button primary full"
            type="submit"
            [disabled]="saving() || !tests().length"
          >
            {{ saving() ? "Creating order…" : "＋ Create test order" }}
          </button>
        </form>
      </section>
      <section class="panel list-panel">
        <div class="list-heading">
          <div>
            <h2>
              {{
                filterDate() === api.today()
                  ? "Today's orders"
                  : filterDate()
                    ? "Orders by date"
                    : "All orders"
              }}
              <span class="count">{{ orders().length }}</span>
            </h2>
            <p>
              {{
                filterDate()
                  ? (filterDate() | date: "EEEE, d MMMM yyyy")
                  : "Your complete order history."
              }}
            </p>
          </div>
          <button
            type="button"
            class="icon-button"
            aria-label="Refresh orders"
            (click)="load()"
          >
            ↻
          </button>
        </div>
        <div class="filter-bar">
          <label for="orders-filter">Order date</label
          ><input
            id="orders-filter"
            type="date"
            [value]="filterDate()"
            (change)="changeDate($any($event.target).value)"
          /><button
            type="button"
            class="text-button"
            (click)="changeDate(api.today())"
          >
            Today</button
          ><button type="button" class="text-button" (click)="changeDate('')">
            All dates
          </button>
        </div>
        @if (loading()) {
          <div class="empty" role="status">Loading lab requests…</div>
        } @else if (!orders().length) {
          <div class="empty">
            <span>▤</span>
            <h3>No orders here yet</h3>
            <p>Create an order or choose a different date.</p>
          </div>
        } @else {
          <div class="order-list">
            @for (order of orders(); track order.id) {
              <article class="order-card">
                <div class="order-card-top">
                  <span class="patient-avatar">{{
                    order.patientName.slice(0, 1).toUpperCase()
                  }}</span>
                  <div class="patient-info">
                    <strong>{{ order.patientName }}</strong
                    ><small>{{ order.phone }}</small>
                  </div>
                  <span
                    class="badge"
                    [class.completed]="order.status === 'COMPLETED'"
                    >{{
                      order.status === "COMPLETED" ? "Completed" : "Pending"
                    }}</span
                  >
                </div>
                <div class="order-details">
                  <div>
                    <strong>{{ order.testName }}</strong
                    ><small
                      >{{ order.sampleType }} <span class="subtle">·</span>
                      {{
                        order.price | currency: "INR" : "symbol" : "1.2-2"
                      }}</small
                    >
                  </div>
                  <a
                    class="button small"
                    routerLink="/results"
                    [queryParams]="{ order: order.id }"
                    >{{
                      order.status === "COMPLETED"
                        ? "View result"
                        : "Enter result"
                    }}
                    <span>↗</span></a
                  >
                </div>
                <div class="order-meta">
                  <span class="mono" [title]="order.orderNumber">{{
                    order.orderNumber
                  }}</span
                  ><span>{{ order.orderDate | date: "dd MMM yyyy" }}</span>
                </div>
              </article>
            }
          </div>
        }
        <div class="panel-footer">
          {{ orders().length }}
          {{ orders().length === 1 ? "order" : "orders" }} in view
          <span>Every request, accounted for</span>
        </div>
      </section>
    </div>
  `,
})
export class OrdersPage {
  api = inject(Api);
  private fb = inject(FormBuilder);
  orders = signal<LabOrder[]>([]);
  tests = signal<LabTest[]>([]);
  filterDate = signal(this.api.today());
  loading = signal(true);
  saving = signal(false);
  error = signal("");
  notice = signal("");
  selectedId = signal(0);
  pending = computed(
    () => this.orders().filter((order) => order.status === "PENDING").length,
  );
  completed = computed(
    () => this.orders().filter((order) => order.status === "COMPLETED").length,
  );
  selectedTest = computed(() =>
    this.tests().find((test) => test.id === this.selectedId()),
  );
  form = this.fb.nonNullable.group({
    patientName: [
      "",
      [
        Validators.required,
        Validators.pattern(/.*\S.*/),
        Validators.maxLength(120),
      ],
    ],
    phone: ["", [Validators.required, Validators.pattern(/^\+?[0-9]{7,15}$/)]],
    testId: [0, [Validators.min(1)]],
    orderDate: [this.api.today(), Validators.required],
  });
  constructor() {
    this.form.controls.testId.valueChanges.subscribe((value) =>
      this.selectedId.set(value),
    );
    this.load();
  }
  invalid(name: keyof typeof this.form.controls) {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }
  load() {
    this.loading.set(true);
    this.error.set("");
    forkJoin({
      tests: this.api.tests(),
      orders: this.api.orders(this.filterDate(), !this.filterDate()),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (value) => {
          this.tests.set(value.tests);
          this.orders.set(value.orders);
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
  changeDate(date: string) {
    this.filterDate.set(date);
    this.load();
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
      .createOrder(this.form.getRawValue())
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (order) => {
          this.form.reset({
            patientName: "",
            phone: "",
            testId: 0,
            orderDate: this.api.today(),
          });
          this.notice.set(
            `Order created for ${order.patientName}. You can now enter the result.`,
          );
          this.filterDate.set(order.orderDate);
          this.load();
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
}
