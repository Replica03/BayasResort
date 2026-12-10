import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { RouterModule } from '@angular/router';
import { ProfileSettingsPage } from './profile-settings.page';
import { HeaderComponent } from '../header.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    RouterModule.forChild([
      {
        path: '',
        component: ProfileSettingsPage
      }
    ]),
    HeaderComponent,
    ProfileSettingsPage 
  ],
})
export class ProfileSettingsPageModule {}
