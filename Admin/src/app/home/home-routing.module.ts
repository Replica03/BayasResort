import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { HomePage } from './home.page';
import { ReservationManagementPage } from './reservation-management.page'; // Import the new page

const routes: Routes = [
  {
    path: '',
    component: HomePage,
  },
  { // Add new route for reservation management
    path: 'reservations', 
    component: ReservationManagementPage 
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class HomePageRoutingModule {}
