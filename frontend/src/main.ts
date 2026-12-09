import { provideZonelessChangeDetection } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { provideHttpClient } from "@angular/common/http";
import { provideRouter, Routes } from "@angular/router";
import { App } from "./app/app";
import { TestsPage } from "./app/tests.page";
import { OrdersPage } from "./app/orders.page";
import { ResultsPage } from "./app/results.page";

const routes: Routes = [
  { path: "", pathMatch: "full", redirectTo: "orders" },
  { path: "tests", component: TestsPage },
  { path: "orders", component: OrdersPage },
  { path: "results", component: ResultsPage },
  { path: "**", redirectTo: "orders" },
];

bootstrapApplication(App, {
  providers: [
    provideHttpClient(),
    provideRouter(routes),
    provideZonelessChangeDetection(),
  ],
}).catch(console.error);
