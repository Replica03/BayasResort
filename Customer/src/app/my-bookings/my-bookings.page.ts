import { Component, OnInit, OnDestroy } from '@angular/core'; 
import { CommonModule } from '@angular/common';
import { AlertController, IonicModule, RefresherCustomEvent } from '@ionic/angular'; 
import { ReservationService } from '../services/reservation.service';
import { AuthService } from '../auth.service';
// import { NotificationsService } from '../notifications/notifications.service';
// import { Notification } from '../notifications/notification.interface';
import { Router, RouterModule } from '@angular/router'; 
import { Reservation } from '../models/reservation.interface';
import { Subscription } from 'rxjs'; 

@Component({
  selector: 'app-my-bookings',
  templateUrl: './my-bookings.page.html',
  styleUrls: ['./my-bookings.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, RouterModule]
})
export class MyBookingsPage implements OnInit, OnDestroy { 
  userBookings: Reservation[] = []; 
  isLoading: boolean = true;
  errorLoading: boolean = false;
  private authSubscription: Subscription | undefined; 

  roomTypes = [
    { value: 'single', name: 'Regular Room', price: 1000, imageUrl: 'assets/images/room1.jpg' },
    { value: 'double', name: 'Suite', price: 2000, imageUrl: 'assets/images/room2.jpg' },
    { value: 'suite', name: 'Family Room', price: 3500, imageUrl: 'assets/images/room3.jpg' },
    { value: 'family', name: 'Cottage', price: 600, imageUrl: 'assets/images/cottage1.jpg' }
  ];

  constructor(
    private reservationService: ReservationService,
    private authService: AuthService,
    private alertController: AlertController,
    // Notification service removed
    private router: Router 
  ) { }

  ngOnInit() {
    console.log('MyBookingsPage: ngOnInit called');
    this.authSubscription = this.authService.authState.subscribe(user => {
      console.log('MyBookingsPage: Auth state changed, user:', user);
      this.loadUserBookings();
    });

  }

  ngOnDestroy() { 
    if (this.authSubscription) {
      this.authSubscription.unsubscribe();
    }
  }

  async loadUserBookings() {
    console.log('MyBookingsPage: loadUserBookings called');
    this.isLoading = true;
    this.errorLoading = false;
    try {
      const user = await this.authService.getCurrentUser();
      console.log('MyBookingsPage: Current user from AuthService:', user);
      if (user && user.uid) {
        console.log('MyBookingsPage: User UID:', user.uid);
        const bookingsFromService: Reservation[] = await this.reservationService.getUserBookings(user.uid);
        console.log('MyBookingsPage: Bookings from service:', bookingsFromService);
        
        this.userBookings = bookingsFromService.sort((a: Reservation, b: Reservation) => {
          const statusA = this.getBookingStatus(a.checkIn, a.checkOut, a.paymentStatus);
          const statusB = this.getBookingStatus(b.checkIn, b.checkOut, b.paymentStatus);          const getGroupOrder = (status: string): number => {
            if (status === 'Paid') return 1;
            if (status === 'Pending') return 2;
            if (status === 'Canceled') return 3;
            return 4;
          };

          const groupOrderA = getGroupOrder(statusA);
          const groupOrderB = getGroupOrder(statusB);

          if (groupOrderA !== groupOrderB) {
            return groupOrderA - groupOrderB; 
          }

          const dateA = new Date(a.createdAt).getTime();
          const dateB = new Date(b.createdAt).getTime();
          
          if (isNaN(dateA) || isNaN(dateB)) { 
             console.warn('Invalid date string encountered in createdAt for sorting:', a.createdAt, b.createdAt);
             return 0; 
          }
          return dateB - dateA;
        });
        console.log('MyBookingsPage: Processed userBookings:', this.userBookings);
      } else {
        console.log('MyBookingsPage: No user or UID found. Clearing bookings.');
        this.userBookings = [];
      }
    } catch (error) {
      console.error('MyBookingsPage: Error loading user bookings:', error);
      this.errorLoading = true;
    } finally {
      this.isLoading = false;
      console.log('MyBookingsPage: loadUserBookings finished. isLoading:', this.isLoading);
    }
  }

  formatDate(dateString: string): string {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }
  getBookingStatus(checkInDate: string, checkOutDate: string, paymentStatus?: string): string {
    if (!paymentStatus) return 'Pending';
    
    switch (paymentStatus.toLowerCase()) {
      case 'cancelled':
        return 'Canceled';
      case 'confirmed':
      case 'paid':
        return 'Paid';
      case 'pending':
        return 'Pending';
      default:
        return 'Pending';
    }
  }

  getRoomTypeName(roomValue: string): string {
    const room = this.roomTypes.find(rt => rt.value === roomValue);
    return room ? room.name : roomValue; 
  }

  navigateToReservation(bookingId: string) {
    if (bookingId) {
      this.router.navigate(['/reservation', bookingId]);
    } else {
      console.error('navigateToReservation called with no bookingId');
    }
  }

  modifyBooking(bookingId: string) {
    console.log('Modify booking:', bookingId);
  }

  async cancelBooking(bookingId: string) {
    const alert = await this.alertController.create({
      header: 'Confirm Cancellation',
      message: 'Are you sure you want to cancel this booking?',
      buttons: [
        {
          text: 'No',
          role: 'cancel',
          cssClass: 'secondary',
        },
        {
          text: 'Yes, Cancel',
          handler: async () => {
            try {
              await this.reservationService.cancelReservation(bookingId);
              console.log('Attempting to add cancellation notification...');
              const user = await this.authService.getCurrentUser();
              const bookingToCancel = this.userBookings.find(b => b.id === bookingId);
              if (user && user.uid && bookingToCancel) {
                console.log('User and booking found for cancellation notification:', { userId: user.uid, bookingId });
                // Notification display only, no service call. You can show a toast or alert here if you want.
              } else {
                console.warn('Cancellation notification NOT created: User, UID, or bookingToCancel missing.', { user, bookingToCancel });
              }

              const successAlert = await this.alertController.create({
                header: 'Cancelled',
                message: 'Your booking has been cancelled.',
                buttons: ['OK']
              });
              await successAlert.present();
              this.loadUserBookings(); 
            } catch (error) {
              console.error('Error cancelling booking:', error);
              const errorAlert = await this.alertController.create({
                header: 'Cancellation Failed',
                message: 'Could not cancel the booking. Please try again.',
                buttons: ['OK']
              });
              await errorAlert.present();
            }
          }
        }
      ]
    });

    await alert.present();
  }

  async doRefresh(event: RefresherCustomEvent) { 
    await this.loadUserBookings();
    event.target.complete();
  }
}
