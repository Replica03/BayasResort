import { Component, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { IonicModule, PopoverController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { AuthService } from './auth.service';
import { Router } from '@angular/router';
import { ProfileMenuComponent } from './profile-menu.component';
import { NotificationsMenuComponent } from './notifications-menu.component';
import { AngularFirestore } from '@angular/fire/compat/firestore';
import { Reservation } from './models/reservation.interface';

interface Notification {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  type: 'reservation' | 'system';
  reservation?: {
    id: string;
    name: string;
    status: string;
  };
}

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [IonicModule, CommonModule],
  template: `
    <ion-header class="resort-header">
      <ion-toolbar>
        <div class="header-container">
          <div class="logo-container">
            <img src="assets/images/pfp.png" alt="Resort Logo" class="resort-logo" onerror="this.src='assets/icon/favicon.png'">
            <span class="resort-name">Bayas Resort</span>
          </div>
          <div class="header-actions">            <ion-button #notifBtn fill="clear" 
                      aria-label="Show notifications" 
                      [attr.aria-expanded]="isNotificationsOpen"
                      aria-haspopup="dialog"
                      (click)="showNotifications($event)">
              <ion-icon slot="icon-only" name="notifications-outline"></ion-icon>
              <ion-badge *ngIf="unreadNotifications > 0" color="danger">{{unreadNotifications}}</ion-badge>
            </ion-button>
            <ion-button fill="clear" (click)="showProfileMenu($event)" aria-label="Open profile menu">
              <ion-icon slot="icon-only" name="person-circle-outline"></ion-icon>
            </ion-button>
          </div>
        </div>
      </ion-toolbar>
    </ion-header>
  `,
  styles: [`    ion-header {
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
      background: var(--ion-color-primary, #3880ff);
    }
    
    ion-toolbar {
      --background: var(--ion-color-primary, #3880ff);
      --border-style: none;
      --color: white;
    }
    
    .header-container {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 16px;
    }
      .logo-container {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .resort-logo {
      width: 45px;
      height: 40px;
      border-radius: 12px;
      object-fit: cover;
      border: 2px solid white;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      transition: transform 0.2s ease;
    }

    .resort-logo:hover {
      transform: scale(1.05);
    }
    
    .resort-name {
      font-size: 1.4rem;
      font-weight: 600;
      color: white;
      letter-spacing: 1px;
      text-shadow: 0 1px 2px rgba(0,0,0,0.1);
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .header-actions ion-button {
      margin: 0 4px;
      height: 48px;
      --color: white;
    }

    .header-actions ion-button::part(native) {
      transition: opacity 0.2s ease;
    }

    .header-actions ion-button:hover::part(native) {
      opacity: 0.8;
    }

    .header-actions ion-icon {
      font-size: 26px;
      color: white;
    }

    ion-badge {
      position: absolute;
      top: 8px;
      right: 8px;
      padding: 4px 8px;
      border-radius: 10px;
    }
  `]
})
export class HeaderComponent implements OnDestroy {
  private currentPopover: HTMLIonPopoverElement | null = null;
  private notificationsPopover: HTMLIonPopoverElement | null = null;
  private notifications: Notification[] = [];
  private lastCheckedTime = 0; 
  unreadNotifications = 0;
  private reservationsSubscription: any;

  @ViewChild('notifBtn', { static: false }) notifBtn!: ElementRef;

  constructor(
    private authService: AuthService,
    private router: Router,
    private popoverCtrl: PopoverController,
    private firestore: AngularFirestore
  ) {
    this.setupReservationListener();
  }

  ngOnDestroy() {
    if (this.reservationsSubscription) {
      this.reservationsSubscription.unsubscribe();
    }
  }

  private async setupReservationListener() {
    const user = await this.authService.getCurrentUser();
    if (!user) return;

    console.log('Setting up notification listener for user:', user.uid);

    const existingReservations = await this.firestore
      .collection<Reservation>('reservations')
      .ref.where('userId', '==', user.uid)
      .where('paymentStatus', '==', 'Paid')
      .orderBy('updatedAt', 'desc')
      .limit(10)
      .get();

    if (!existingReservations.empty) {
      console.log('Found existing paid reservations:', existingReservations.size);
      existingReservations.forEach(doc => {
        const reservation = { ...doc.data(), id: doc.id };
        console.log('Adding notification for reservation:', reservation);
        this.addNotification({
          id: reservation.id,
          title: 'Booking Confirmed',
          message: `Your booking has been paid and confirmed!`,
          createdAt: reservation.updatedAt,
          read: false,
          type: 'reservation',
          reservation: {
            id: reservation.id,
            name: reservation.name || 'Booking',
            status: reservation.paymentStatus
          }
        });
      });
    } else {
      console.log('No existing paid reservations found');
    }

    console.log('Setting up real-time listener for new paid reservations');
    this.reservationsSubscription = this.firestore
      .collection<Reservation>('reservations', ref => 
        ref.where('userId', '==', user.uid)
          .where('paymentStatus', '==', 'Paid')
          .orderBy('updatedAt', 'desc')
      )
      .stateChanges()
      .subscribe(changes => {
        console.log('Received reservation changes:', changes.length);
        for (const change of changes) {
          if (change.type === 'modified' || change.type === 'added') {
            const reservation = { ...change.payload.doc.data(), id: change.payload.doc.id };
            console.log('Processing reservation change:', reservation);
            const timestamp = new Date(reservation.updatedAt).getTime();
            
            if (timestamp > this.lastCheckedTime) {
              console.log('Adding new notification for reservation:', reservation.id);
              this.addNotification({
                id: change.payload.doc.id,
                title: 'Booking Confirmed',
                message: `Your booking has been paid and confirmed!`,
                createdAt: new Date().toISOString(),
                read: false,
                type: 'reservation',
                reservation: {
                  id: reservation.id,
                  name: reservation.name || 'Booking',
                  status: reservation.paymentStatus
                }
              });
            }
          }
        }
      });
  }

  private addNotification(notification: Notification) {
    const existingIndex = this.notifications.findIndex(n => n.id === notification.id);
    if (existingIndex === -1) {
      console.log('Adding new notification:', notification);
      this.notifications.unshift(notification);
      this.unreadNotifications++;
    } else {
      console.log('Notification already exists:', notification.id);
    }
  }
  async showNotifications(event: any) {
    if (this.notificationsPopover) {
      await this.notificationsPopover.dismiss();
      return;
    }    const popover = await this.popoverCtrl.create({
      component: NotificationsMenuComponent,
      componentProps: {
        notifications: this.notifications || []
      },
      event: event,
      alignment: 'center',
      arrow: false,
      translucent: true,
      cssClass: 'notifications-menu-popover',
      backdropDismiss: true,
      showBackdrop: true,
      htmlAttributes: {
        'role': 'dialog',
        'aria-labelledby': 'notifications-title'
      }
    });

    this.notificationsPopover = popover;
    
    popover.onDidDismiss().then(({ data }) => {
      if (data?.action === 'view' && data?.id) {
        this.router.navigate(['/my-bookings', data.id]);
      }

      this.notificationsPopover = null;
      this.markNotificationsAsRead();
      
      if (this.notifBtn?.nativeElement) {
        this.notifBtn.nativeElement.focus();
      }
    });

    await popover.present();
  }

  private markNotificationsAsRead() {
    this.notifications.forEach(notification => notification.read = true);
    this.unreadNotifications = 0;
    this.lastCheckedTime = Date.now();
  }

  async showProfileMenu(event: any) {
    if (this.currentPopover) {
      await this.currentPopover.dismiss();
    }

    const popover = await this.popoverCtrl.create({
      component: ProfileMenuComponent,
      event: event,
      translucent: true,
      size: 'auto',
      cssClass: 'profile-menu-popover',
      htmlAttributes: {
        'role': 'dialog',
        'aria-labelledby': 'profile-menu-title'
      }
    });

    this.currentPopover = popover;
    popover.onDidDismiss().then(() => {
      this.currentPopover = null;
    });

    await popover.present();
  }

  get isNotificationsOpen(): boolean {
    return !!this.notificationsPopover;
  }
}