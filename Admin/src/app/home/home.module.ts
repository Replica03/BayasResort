import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { FormsModule } from '@angular/forms';
import { HomePage } from './home.page';
import { ReservationManagementPage } from './reservation-management.page'; // Import the standalone page

import { HomePageRoutingModule } from './home-routing.module';


@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    HomePageRoutingModule,
    ReservationManagementPage // Import the standalone component
  ],
  declarations: [HomePage] // Remove ReservationManagementPage from declarations
})
export class HomePageModule {}
