import {
  HttpClient,
  HttpErrorResponse,
  HttpParams,
} from "@angular/common/http";
import { Injectable, inject, signal } from "@angular/core";

export interface LabTest {
  id: number;
  name: string;
  code: string;
  sampleType: string;
  normalRange: string;
  price: number;
}
export interface LabOrder {
  id: number;
  orderNumber: string;
  patientName: string;
  phone: string;
  testId: number;
  testName: string;
  testCode: string;
  sampleType: string;
  normalRange: string;
  price: number;
  orderDate: string;
  status: "PENDING" | "COMPLETED";
  resultValue: string | null;
  technicianNotes: string | null;
  createdAt: string;
  completedAt: string | null;
}
export type NewTest = Omit<LabTest, "id">;
export interface NewOrder {
  patientName: string;
  phone: string;
  testId: number;
  orderDate: string;
}

export function localToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join("-");
}

@Injectable({ providedIn: "root" })
export class Api {
  private http = inject(HttpClient);
  today = signal(localToday());
  connected = signal<boolean | null>(null);

  checkConnection() {
    this.http.get<{ status: string; today: string }>("/api/health").subscribe({
      next: (value) => {
        this.today.set(value.today);
        this.connected.set(true);
      },
      error: () => this.connected.set(false),
    });
  }
  tests(search = "") {
    return this.http.get<LabTest[]>("/api/tests", { params: { search } });
  }
  createTest(input: NewTest) {
    return this.http.post<LabTest>("/api/tests", input);
  }
  orders(date?: string, all = false) {
    let params = new HttpParams();
    if (all) params = params.set("all", true);
    else if (date) params = params.set("date", date);
    return this.http.get<LabOrder[]>("/api/orders", { params });
  }
  order(id: number) {
    return this.http.get<LabOrder>(`/api/orders/${id}`);
  }
  createOrder(input: NewOrder) {
    return this.http.post<LabOrder>("/api/orders", input);
  }
  complete(
    id: number,
    input: { resultValue: string; technicianNotes: string },
  ) {
    return this.http.put<LabOrder>(`/api/orders/${id}/result`, input);
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0 || error.status === 502 || error.status === 504)
      return "Cannot reach the lab server. Check that the backend is running, then try again.";
    if (
      error.error?.fieldErrors &&
      Object.keys(error.error.fieldErrors).length
    ) {
      return Object.entries(error.error.fieldErrors)
        .map(([field, message]) => `${field}: ${message}`)
        .join(" · ");
    }
    if (typeof error.error?.message === "string") return error.error.message;
  }
  return "Something went wrong. Please try again.";
}
