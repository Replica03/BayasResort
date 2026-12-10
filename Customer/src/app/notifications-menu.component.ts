import { Component, OnInit, OnDestroy, Input } from '@angular/core';
import { IonicModule, PopoverController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { Notification } from './notifications/notification.interface';
import { NotificationsService } from './notifications/notifications.service';
import { ReservationService } from './services/reservation.service';
import { AuthService } from './auth.service';
import { Reservation } from './models/reservation.interface';

@Component({
  selector: 'app-notifications-menu',
  standalone: true,
  imports: [IonicModule, CommonModule],  template: `
    <div class="notifications-menu" [attr.inert]="!notifications.length && !isLoading">
      <div class="notifications-header">
        <div class="header-content">
          <h3 id="notifications-title">Notifications</h3>
          <ion-button fill="clear" size="small" *ngIf="notifications.length > 0" (click)="markAllRead()">
            Mark all as read
          </ion-button>
        </div>
      </div>

      <ion-list lines="none" class="notification-list" [attr.aria-busy]="isLoading">
        <div class="loading-container" *ngIf="isLoading" aria-live="polite">
          <ion-spinner></ion-spinner>
          <p>Loading notifications...</p>
        </div>

        <ion-item *ngIf="!isLoading && notifications.length === 0" lines="none" class="empty-state">
          <ion-label color="medium" class="ion-text-center">
            <ion-icon name="notifications-off-outline" class="empty-icon"></ion-icon>
            <p>No notifications</p>
          </ion-label>
        </ion-item>

        <ion-item-sliding *ngFor="let notification of notifications; trackBy: trackByFn">
          <ion-item [class.unread]="!notification.read" 
                   button
                   detail="false" 
                   (click)="viewNotificationDetails(notification)">
            <ion-icon slot="start" 
                    [name]="notification.type === 'reservation' ? 'calendar' : 'information-circle'" 
                    [color]="notification.read ? 'medium' : 'primary'"></ion-icon>
            <ion-label class="notification-content">
              <h2>{{ notification.title }}</h2>
              <p>{{ notification.message }}</p>
              <p class="notification-time">{{ formatTime(notification.createdAt) }}</p>
            </ion-label>
            <ion-badge slot="end" *ngIf="!notification.read" color="primary" class="new-badge">New</ion-badge>
          </ion-item>
          <ion-item-options side="end">
            <ion-item-option (click)="markAsRead(notification); $event.stopPropagation()" 
                           color="primary" 
                           *ngIf="!notification.read">
              <ion-icon slot="icon-only" name="checkmark-circle"></ion-icon>
            </ion-item-option>
            <ion-item-option (click)="deleteNotification(notification); $event.stopPropagation()" 
                           color="danger">
              <ion-icon slot="icon-only" name="trash"></ion-icon>
            </ion-item-option>
          </ion-item-options>
        </ion-item-sliding>
      </ion-list>
    </div>
  `,  styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }    .notifications-menu {
      width: 100%;
      max-width: 400px;
      background: var(--ion-background-color);
      border-radius: 12px;
      overflow: hidden;
      max-height: 80vh;
      display: flex;
      flex-direction: column;
    }

    .notifications-header {
      padding: 20px;
      background: var(--ion-color-light);
      border-bottom: 1px solid rgba(0,0,0,0.05);
    }

    .header-content {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    h3 {
      margin: 0;
      font-size: 15px;
      font-weight: 500;
      color: var(--ion-color-dark);
    }

    ion-list {
      padding: 8px 0;
    }    ion-item {
      --padding-start: 20px;
      --padding-end: 20px;
      --padding-top: 16px;
      --padding-bottom: 16px;
      --border-color: transparent;
      --min-height: 72px;

      &.unread {
        --background: rgba(var(--ion-color-primary-rgb), 0.05);
      }

      &:hover {
        --background: rgba(var(--ion-color-medium-rgb), 0.05);
      }
    }

    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 32px 16px;
      
      p {
        margin-top: 12px;
        color: var(--ion-color-medium);
      }
    }

    .empty-state {
      --background: transparent;

      ion-label {
        display: flex;
        flex-direction: column;
        align-items: center;
      }

      .empty-icon {
        font-size: 48px;
        margin-bottom: 16px;
        color: var(--ion-color-medium);
      }
    }

    ion-icon {
      font-size: 20px;
      margin-right: 8px;
    }    .notification-content {
      h2 {
        margin: 0;
        font-size: 16px;
        font-weight: 500;
      }

      p {
        margin: 6px 0 0;
        font-size: 14px;
        color: var(--ion-color-medium);
        line-height: 1.4;
      }

      .notification-time {
        font-size: 12px;
        margin-top: 8px;
        color: var(--ion-color-medium-shade); 
      }
    }

    .new-badge {
      --padding-start: 8px;
      --padding-end: 8px;
      font-size: 12px;
      font-weight: 500;
      border-radius: 12px;
    }
  `]
})
export class NotificationsMenuComponent implements OnInit, OnDestroy {
  @Input() notifications: Notification[] = [];
  isLoading: boolean = true;
  private authSubscription?: Subscription;
  private bookingsSubscription?: Subscription;

  constructor(
    private reservationService: ReservationService,
    private authService: AuthService, 
    private notificationsService: NotificationsService,
    private router: Router,
    private popoverCtrl: PopoverController
  ) {}

  trackByFn(index: number, notification: Notification): string {
    return notification.id;
  }
  async loadUserBookings(userId: string): Promise<void> {
    this.isLoading = true;
    try {
      const bookings = await this.reservationService.getUserBookings(userId);
      this.notifications = bookings
        .filter((booking: Reservation) => booking.paymentStatus === 'Paid')
        .map((booking: Reservation): Notification => ({
          id: `booking-${booking.id}`,
          title: 'Booking Confirmed',
          message: `Your booking for ${this.getRoomTypeName(booking.roomType)} from ${this.formatDate(booking.checkIn)} to ${this.formatDate(booking.checkOut)} is confirmed.`,
          type: 'reservation',
          createdAt: booking.createdAt,
          read: false,
          reservation: {
            id: booking.id,
            name: booking.name,
            status: booking.status
          }
        }));
    } catch (error) {
      console.error('Error loading bookings:', error);
    } finally {
      this.isLoading = false;
    }
  }

  private getRoomTypeName(roomValue: string): string {
    const roomTypes = [
      { value: 'single', name: 'Regular Room' },
      { value: 'double', name: 'Suite' },
      { value: 'suite', name: 'Family Room' },
      { value: 'family', name: 'Cottage' }
    ];
    const room = roomTypes.find(rt => rt.value === roomValue);
    return room ? room.name : roomValue;
  }

  private formatDate(dateString: string): string {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  async refreshNotifications() {
    const user = await this.authService.getCurrentUser();
    if (user) {
      await this.loadUserBookings(user.uid);
    }
  }  ngOnInit(): void {
    this.authSubscription = this.authService.authState.subscribe(user => {
      if (user) {
        this.loadUserBookings(user.uid);
      }
    });
  }

  async viewNotificationDetails(notification: Notification): Promise<void> {
    if (notification.type === 'reservation' && notification.reservation) {
      await this.markAsRead(notification);
      await this.popoverCtrl.dismiss({
        action: 'view',
        id: notification.reservation.id
      });
    }
  }

  async markAsRead(notification: Notification): Promise<void> {
    if (!notification.read) {
      notification.read = true;
    }
  }
  async markAllRead(): Promise<void> {
    console.log('markAllRead button clicked'); // Diagnostic log
    try {
      // Mark all as read
      this.notifications = this.notifications.map(notification => ({
        ...notification,
        read: true
      }));

      // If we have a notificationsService, update the store
      if (this.notificationsService) {
        await this.notificationsService.markAllAsRead();
      }

      // Dismiss popover after marking all as read
      await this.popoverCtrl.dismiss({
        action: 'markAllRead'
      });
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  }

  async deleteNotification(notification: Notification): Promise<void> {
    const index = this.notifications.indexOf(notification);
    if (index > -1) {
      this.notifications.splice(index, 1);
    }
  }

  formatTime(dateStr: string): string {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 1000 / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 60) {
      return `${minutes} min ago`;
    } else if (hours < 24) {
      return `${hours}h ago`;
    } else if (days === 1) {
      return 'Yesterday';
    } else if (days < 7) {
      return `${days} days ago`;
    } else {
      return date.toLocaleDateString();
    }
  }

  ngOnDestroy(): void {
    if (this.authSubscription) {
      this.authSubscription.unsubscribe();
    }
    if (this.bookingsSubscription) {
      this.bookingsSubscription.unsubscribe();
    }
  }
}