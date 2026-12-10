import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { FormsModule } from '@angular/forms';

import { MyBookingsPageRoutingModule } from './my-bookings-routing.module';

@NgModule({
  imports: [
    CommonModule,
    FormsModule, 
    IonicModule,
    MyBookingsPageRoutingModule
  ],

})
export class MyBookingsPageModule {}
