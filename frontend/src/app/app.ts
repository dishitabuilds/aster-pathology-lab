import { Component, inject } from "@angular/core";
import { DatePipe } from "@angular/common";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { Api } from "./api";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, DatePipe],
  template: `
    <a class="skip-link" href="#main">Skip to content</a>
    <div class="workspace">
      <aside class="sidebar no-print">
        <a class="brand" routerLink="/orders" aria-label="Aster Pathology home"
          ><span class="brand-mark">✚</span
          ><span>Aster<span class="brand-sub">PATHOLOGY</span></span></a
        >
        <div class="nav-label">LAB WORKSPACE</div>
        <nav aria-label="Main navigation">
          <a routerLink="/orders" routerLinkActive="active"
            ><span class="nav-icon" aria-hidden="true">▤</span>Test orders<span
              class="nav-arrow"
              >›</span
            ></a
          >
          <a routerLink="/results" routerLinkActive="active"
            ><span class="nav-icon" aria-hidden="true">◷</span>Result entry<span
              class="nav-arrow"
              >›</span
            ></a
          >
          <a routerLink="/tests" routerLinkActive="active"
            ><span class="nav-icon" aria-hidden="true">⊞</span>Test master<span
              class="nav-arrow"
              >›</span
            ></a
          >
        </nav>
        <div class="sidebar-note">
          <span class="note-icon">✧</span
          ><strong>A little clarity.<br />A better lab day.</strong>
          <p>One place for your tests,<br />orders and completed results.</p>
        </div>
        <div class="sidebar-footer">
          <span class="avatar">LT</span
          ><span>Lab technician<small>Pathology workspace</small></span>
        </div>
      </aside>
      <div class="main-area">
        <header class="topbar no-print">
          <span>Workspace <span class="crumb">/</span> Pathology</span>
          <div class="topbar-right">
            <span class="connection" [class.offline]="api.connected() === false"
              ><i></i
              >{{
                api.connected() === true
                  ? "Server connected"
                  : api.connected() === false
                    ? "Server unavailable"
                    : "Connecting…"
              }}</span
            ><span class="date-chip">{{
              api.today() | date: "EEE, dd MMM yyyy"
            }}</span>
          </div>
        </header>
        <main id="main" tabindex="-1"><router-outlet /></main>
        <footer class="page-footer no-print">
          Aster Pathology <span>Simple workflows. Clear results.</span>
        </footer>
      </div>
    </div>
  `,
})
export class App {
  api = inject(Api);
  constructor() {
    this.api.checkConnection();
  }
}
