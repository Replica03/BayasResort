import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    path: 'auth',
    loadChildren: () => import('./home/home.module').then(m => m.HomePageModule)
  },
  {
    path: 'tabs',
    loadChildren: () => import('./tabs/tabs.module').then(m => m.TabsPageModule)
  },
  {
    path: 'my-bookings',
    loadComponent: () => import('./my-bookings/my-bookings.page').then(m => m.MyBookingsPage)
  },
  {
    path: 'profile-settings',
    loadComponent: () => import('./profile-settings/profile-settings.page').then(m => m.ProfileSettingsPage)
  },
  {
    path: 'reservation',
    loadComponent: () => import('./reservation/reservation.page').then(m => m.ReservationPage)
  },
  {
    path: 'reservation/:id', 
    loadComponent: () => import('./reservation/reservation.page').then(m => m.ReservationPage)
  },
  {
    path: '',
    redirectTo: 'auth',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: 'auth',
    pathMatch: 'full'
  }
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule {}