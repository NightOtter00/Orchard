import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ProgressStore } from '@/app/core/progress.store';
import { Header } from '@/app/components/header';
import { Footer } from '@/app/components/footer';

/** Shell dell'app: header, pagina corrente, footer. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer],
  template: `
    <app-header />
    <router-outlet />
    <app-footer />
  `,
})
export class App {
  /**
   * Iniettato qui per creare lo store al bootstrap: l'idratazione da
   * localStorage parte dopo il primo render, evitando mismatch di hydration.
   */
  protected readonly progress = inject(ProgressStore);
}
