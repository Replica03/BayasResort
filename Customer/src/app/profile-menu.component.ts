import { Component, OnInit, OnDestroy } from '@angular/core';
import { IonicModule, PopoverController, LoadingController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from './auth.service';
import { ReservationService } from './services/reservation.service';
import { Subscription } from 'rxjs';
import { Reservation } from './models/reservation.interface'; // Added import

@Component({
  selector: 'app-profile-menu',  standalone: true,
  imports: [IonicModule, CommonModule, RouterModule],
  template: `
    <div class="profile-menu">
      <div class="profile-header">
        <div class="user-info">
          <ion-avatar>
            <img [src]="userAvatar" alt="Profile picture">
          </ion-avatar>
          <div class="user-details">
            <h3>{{ username }}</h3>
            <p>{{ currentDateTime }}</p>
          </div>
        </div>
      </div>

      <ion-list lines="none">
        <!-- Only show these items if user is logged in -->
        <ng-container *ngIf="isLoggedIn">
          <ion-item button (click)="navigateToMyBookings()" detail="true"> 
            <ion-icon name="calendar-outline" slot="start" color="primary"></ion-icon>
            <ion-label>My Bookings</ion-label>
          </ion-item>

          <ion-item button routerLink="/profile-settings" detail="true" (click)="dismissPopover()">
            <ion-icon name="settings-outline" slot="start" color="medium"></ion-icon>
            <ion-label>Profile Settings</ion-label>
          </ion-item>

          <ion-item lines="none" button (click)="signOut()">
            <ion-icon name="log-out-outline" slot="start" color="danger"></ion-icon>
            <ion-label color="danger">Sign Out</ion-label>
          </ion-item>
        </ng-container>

        <!-- Show these items if user is not logged in -->
        <ng-container *ngIf="!isLoggedIn">
          <ion-item button (click)="navigateToSignIn()">
            <ion-icon name="person-outline" slot="start" color="primary"></ion-icon>
            <ion-label>Sign In</ion-label>
          </ion-item>

          <ion-item button (click)="navigateToSignUp()">
            <ion-icon name="person-add-outline" slot="start" color="success"></ion-icon>
            <ion-label>Create Account</ion-label>
          </ion-item>
        </ng-container>
      </ion-list>
    </div>
  `,
 styles: [`
    .profile-menu {
      width: 100%;
      max-width: 350px;
      background: var(--ion-background-color);
      border-radius: 12px;
      overflow: hidden;
    }

    .profile-header {
      padding: 16px;
      background: var(--ion-color-light);
      border-bottom: 1px solid rgba(0,0,0,0.05);
    }

    .user-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    ion-avatar {
      width: 40px;
      height: 40px;
    }

    .user-details {
      h3 {
        margin: 0;
        font-size: 15px;
        font-weight: 500;
        color: var(--ion-color-dark);
      }

      p {
        margin: 4px 0 0;
        font-size: 12px;
        color: var(--ion-color-medium);
      }
    }

    ion-list {
      padding: 8px 0;
    }

    ion-item {
      --padding-start: 16px;
      --padding-end: 16px;
      --padding-top: 12px;
      --padding-bottom: 12px;
      --border-color: transparent;

      ion-icon {
        font-size: 20px;
        margin-right: 8px;
      }

      ion-label {
        font-size: 14px;
        font-weight: 400;
      }
    }
  `]
})
export class ProfileMenuComponent implements OnInit, OnDestroy {
  username: string = 'Guest';
  currentDateTime: string = '2025-05-13 15:08:44'; 
  userAvatar: string = 'assets/images/default_avatar.jpg'; 
  isLoggedIn: boolean = false;
  private authStateSubscription?: Subscription;
  private currentUser: any = null; 

  constructor(
    private authService: AuthService,
    private router: Router,
    private popoverCtrl: PopoverController,
    private loadingCtrl: LoadingController,
    private reservationService: ReservationService
  ) {}

  async ngOnInit() {
    this.authStateSubscription = this.authService.authState.subscribe(async user => {
      this.currentUser = user; 
      if (user) {
        this.isLoggedIn = true;
        this.username = user.displayName || 'Replica03';
        this.userAvatar = user.photoURL || 'assets/images/default_avatar.png'; 
      } else {
        this.isLoggedIn = false;
        this.username = 'Guest';
        this.userAvatar = 'assets/images/default_avatar.png';
      }
    });
  }

  ngOnDestroy() {
    if (this.authStateSubscription) {
      this.authStateSubscription.unsubscribe();
    }
  }

  async dismissPopover() {
    await this.popoverCtrl.dismiss();
  }

  async navigateToSignIn() {
    const loading = await this.loadingCtrl.create({
      message: 'Please wait...',
      spinner: 'circles'
    });
    await loading.present();
    try {
      await this.popoverCtrl.dismiss({ action: 'signin' });
      await this.router.navigate(['/auth'], { state: { showSignIn: true } });
    } finally {
      await loading.dismiss();
    }
  }

  async navigateToSignUp() {
    const loading = await this.loadingCtrl.create({
      message: 'Please wait...',
      spinner: 'circles'
    });
    await loading.present();
    try {
      await this.popoverCtrl.dismiss({ action: 'signup' });
      await this.router.navigate(['/auth'], { state: { showSignUp: true } });
    } finally {
      await loading.dismiss();
    }
  }

  async navigateToMyBookings() { 
    await this.dismissPopover();
    await this.router.navigate(['/my-bookings']);
  }

  async signOut() {
    try {
      await this.popoverCtrl.dismiss();
      await this.authService.signOut();
      await this.router.navigate(['/'], { replaceUrl: true });
    } catch (error) {
      console.error('Sign out error:', error);
    }
  }

  async makeReservation() {
    if (!this.currentUser) {
      alert('You must be logged in to make a reservation.');
      return;
    }
    try {
      const reservationData: Omit<Reservation, 'id' | 'userId' | 'username' | 'createdAt' | 'updatedAt' | 'status'> = {
        name: this.currentUser.displayName || 'User',
        email: this.currentUser.email || 'user@example.com',
        phone: '', 
        checkIn: new Date().toISOString().split('T')[0], 
        checkOut: new Date(Date.now() + 86400000).toISOString().split('T')[0], 
        guests: 1,
        adults: 1,
        children: 0,
        roomType: 'single', 
        requests: 'Reserved from profile menu',
        paymentMethod: 'pay_at_resort', 
        totalAmount: 1000, 
        numberOfNights: 1,
        paymentStatus: 'Pending', 
      };
      await this.reservationService.addReservation(reservationData);
      alert('Reservation successful! (Placeholder details used)');
    } catch (err) {
      console.error('Reservation failed from profile menu:', err);
      alert('Reservation failed: ' + (err instanceof Error ? err.message : String(err)));
    }
  }
}