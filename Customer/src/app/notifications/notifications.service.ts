import { Injectable, OnDestroy } from '@angular/core';
import { AngularFirestore, AngularFirestoreCollection } from '@angular/fire/compat/firestore';
import { Observable, Subscription } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService } from '../auth.service';
import { Reservation } from '../models/reservation.interface';
import { ReservationService } from '../services/reservation.service';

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

@Injectable({
  providedIn: 'root'
})
export class NotificationsService implements OnDestroy {
  private notificationsCollection: AngularFirestoreCollection<Notification> | null = null;
  notifications$: Observable<Notification[]>;
  private userId: string | null = null;
  private authSubscription: Subscription;
  private bookingsSubscription: Subscription | undefined;

  constructor(
    private afs: AngularFirestore,
    private authService: AuthService,
    private reservationService: ReservationService
  ) {
    this.notifications$ = new Observable<Notification[]>(); // Initialize to prevent undefined errors
    this.authSubscription = this.authService.authState.subscribe(user => {
      if (user && user.uid) {
        this.userId = user.uid;
        this.notificationsCollection = this.afs.collection<Notification>(`users/${this.userId}/notifications`, ref => ref.orderBy('createdAt', 'desc'));
        this.notifications$ = this.notificationsCollection.valueChanges({ idField: 'id' });
        this.fetchPaidBookingNotifications(); // Call it here when user is authenticated
      } else {
        this.userId = null;
        this.notificationsCollection = null;
        // User logged out, might want to clear local notifications or set to empty
        this.notifications$ = new Observable<Notification[]>(subscriber => subscriber.next([]));
        if (this.bookingsSubscription) {
          this.bookingsSubscription.unsubscribe();
        }
      }
    });
  }

  async addNotification(notificationData: Omit<Notification, 'id' | 'createdAt' | 'read'>): Promise<void> {
    if (!this.userId || !this.notificationsCollection) {
      console.error('User not logged in or notifications collection not initialized');
      return;
    }
    const newNotification: Notification = {
      id: this.afs.createId(),
      ...notificationData,
      createdAt: new Date().toISOString(),
      read: false
    };
    
    await this.notificationsCollection.doc(newNotification.id).set(newNotification);
  }

  async markAsRead(notificationId: string): Promise<void> {
    if (this.userId && this.notificationsCollection) {
      await this.notificationsCollection.doc(notificationId).update({ read: true });
    }
  }

  async markAllAsRead(): Promise<void> {
    if (!this.userId || !this.notificationsCollection) return;
    const batch = this.afs.firestore.batch();
    const querySnapshot = await this.notificationsCollection.ref.where('read', '==', false).get();
    querySnapshot.forEach(doc => {
      batch.update(doc.ref, { read: true });
    });
    await batch.commit();
  }

  async deleteNotification(notificationId: string): Promise<void> {
    if (this.userId && this.notificationsCollection) {
      await this.notificationsCollection.doc(notificationId).delete();
    }
  }

  async fetchPaidBookingNotifications() {
    if (!this.userId) return;

    try {
      const bookings = await this.reservationService.getUserBookings(this.userId);
      const paidBookings = bookings.filter(booking => booking.paymentStatus === 'Paid');

      if (!this.notificationsCollection) return;

      // Create notifications for paid bookings
      for (const booking of paidBookings) {
        const notificationId = `booking-${booking.id}`;
        const notificationRef = this.notificationsCollection.doc(notificationId);
        const docSnapshot = await notificationRef.get().toPromise();

        if (!docSnapshot?.exists) {
          const notification: Notification = {
            id: notificationId,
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
          };

          await notificationRef.set(notification);
        }
      }
    } catch (error: unknown) {
      console.error("Error fetching user bookings for notifications:", error);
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

  private formatDate(dateString: string | undefined): string {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch (e) {
      return 'Invalid Date';
    }
  }

  ngOnDestroy() {
    if (this.authSubscription) {
      this.authSubscription.unsubscribe();
    }
    if (this.bookingsSubscription) {
      this.bookingsSubscription.unsubscribe();
    }
  }
}