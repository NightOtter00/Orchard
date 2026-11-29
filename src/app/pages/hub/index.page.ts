import { Component } from '@angular/core';
import { type RouteMeta } from '@analogjs/router';
import { authGuard } from '@/app/core/auth.guard';
import { HubHome } from '@/app/components/hub-home';

export const routeMeta = {
  title: 'Hub',
  canActivate: [authGuard],
} satisfies RouteMeta;

/** Dashboard dell'area privata. */
@Component({
  selector: 'app-hub-page',
  imports: [HubHome],
  template: `<app-hub-home />`,
})
export default class HubPage {}
