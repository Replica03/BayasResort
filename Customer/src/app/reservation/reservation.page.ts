import { Component, OnInit, OnDestroy } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router'; 
import { RouterModule } from '@angular/router';
import { AuthService } from '../auth.service';
import { HeaderComponent } from '../header.component'; 
import { FormsModule } from '@angular/forms';
import { ReservationService } from '../services/reservation.service';
import { Timestamp } from 'firebase/firestore'; 

@Component({
  selector: 'app-reservation',
  templateUrl: './reservation.page.html',
  styleUrls: ['./reservation.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, RouterModule, HeaderComponent, FormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class ReservationPage implements OnInit, OnDestroy {
  reservationData = {
    name: '',
    email: '',
    phone: '', 
    checkIn: '',
    checkOut: '',
    guests: 1,
    adults: 1, 
    children: 0, 
    roomType: '', 
    requests: '',
    paymentMethod: 'pay_at_resort', 
    totalAmount: 0, 
    numberOfNights: 0
  };

  roomTypes = [
    { value: 'single', name: 'Regular Room', price: 1000, imageUrl: 'assets/images/room1.jpg' },
    { value: 'double', name: 'Suite', price: 2000, imageUrl: 'assets/images/room2.jpg' },
    { value: 'suite', name: 'Family Room', price: 3500, imageUrl: 'assets/images/room3.jpg' },
    { value: 'family', name: 'Cottage', price: 600, imageUrl: 'assets/images/cottage1.jpg' }
  ];
  selectedRoomImageUrl: string = 'assets/images/resort.JPG';

  paymentMethods = [
    { value: 'bank_transfer', name: 'Bank Transfer', icon: 'card-outline', type: 'icon' },
    { value: 'pay_at_resort', name: 'Pay at Resort', icon: 'cash-outline', type: 'icon' } 
  ];bookingSuccessful: boolean = false;
  confirmedBookingId: string | null = null;
  bookingError: string | null = null;
  paymentMethodUsed: string = '';
  showBankTransferInstructions: boolean = false; 
  private authStateSubscription: any;

  private bookingIdToModify: string | null = null; 
  isEditMode: boolean = false; 
  isGuestUser: boolean = false;

  dateSelectionMode: 'checkIn' | 'checkOut' = 'checkIn';
  showDatePicker = false;
  selectedDate: string = '';
  today = new Date().toISOString();

  referenceNumber: string = '';
  referenceNumberSubmitted: boolean = false;

  constructor(
    private router: Router,
    private authService: AuthService,
    private reservationService: ReservationService,
    private route: ActivatedRoute 
  ) { }

  get selectedRoomNameDisplay(): string {
    const selectedRoom = this.roomTypes.find(room => room.value === this.reservationData.roomType);
    return selectedRoom ? selectedRoom.name : 'N/A';
  }  ngOnInit() {
    this.route.paramMap.subscribe((params: any) => {
      const id = params.get('id');
      if (id) {
        this.bookingIdToModify = id;
        this.isEditMode = true;
        this.loadBookingForModification(id);
      } else {
        this.isEditMode = false;
        this.onReservationDataChange();
        this.updateSelectedRoomImage();
        this.loadUserData();
      }
    });

    this.authStateSubscription = this.authService.authState.subscribe(async user => {
      if (user) {
        if (user.isAnonymous) {
          this.isGuestUser = true;
        } else {
          this.isGuestUser = false;
        }
        if (user.displayName && !this.reservationData.name) {
          this.reservationData.name = user.displayName;
        }
        if (user.email && !this.reservationData.email) {
          this.reservationData.email = user.email;
        }
        console.log('Auth state changed - user signed in:', user.displayName, user.email);
      } else {
        this.isGuestUser = true;
        console.log('Auth state changed - user signed out');
      }
    });
  }
  
  ngOnDestroy() {

    if (this.authStateSubscription) {
      this.authStateSubscription.unsubscribe();
    }
  }
  async loadUserData() {
    try {
      const user = await this.authService.getCurrentUser();
      if (user) {
        if (user.displayName && !this.reservationData.name) {
          this.reservationData.name = user.displayName;
        }
        if (user.email && !this.reservationData.email) {
          this.reservationData.email = user.email;
        }
        console.log('User data loaded from authentication:', user.displayName, user.email);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  }

  async loadBookingForModification(bookingId: string) {
    try {
      const booking = await this.reservationService.getBookingById(bookingId);
      if (booking) {
        const checkInDate = (booking.checkIn && typeof (booking.checkIn as any).toDate === 'function') 
                            ? (booking.checkIn as any).toDate().toISOString() 
                            : booking.checkIn; 
        const checkOutDate = (booking.checkOut && typeof (booking.checkOut as any).toDate === 'function') 
                             ? (booking.checkOut as any).toDate().toISOString() 
                             : booking.checkOut;

        this.reservationData = {
          name: booking.name,
          email: booking.email,
          phone: booking.phone,
          checkIn: checkInDate,
          checkOut: checkOutDate,
          guests: booking.guests,
          adults: booking.adults,
          children: booking.children,
          roomType: booking.roomType,
          requests: booking.requests || '',
          paymentMethod: booking.paymentMethod,
          totalAmount: 0, 
          numberOfNights: 0 
        };
        this.onReservationDataChange();
      } else {
        console.error('Booking not found for ID:', bookingId);
        this.bookingError = 'Could not load booking details for modification.';
      }
    } catch (error) {
      console.error('Error loading booking for modification:', error);
      this.bookingError = 'There was an error loading your booking. Please try again.';
    }
  }

  selectRoomType(roomValue: string) {
    this.reservationData.roomType = roomValue;
    this.onReservationDataChange(); 
  }
  goToHome() {
    this.router.navigate(['/home']);
  }
  
  goToExplore() {
    this.router.navigate(['/explore']);
  }
  
  async signOut() {
    try {
      await this.authService.signOut();
      await this.router.navigate(['/home']);
    } catch (error) {
      console.error('Error signing out:', error);
    }
  }  async submitReservation() {
    this.bookingSuccessful = false;
    this.confirmedBookingId = null;
    this.bookingError = null;
    this.showBankTransferInstructions = false; // reset
    try {
      this.calculateTotalAmount();
      if (this.reservationData.totalAmount <= 0 && this.reservationData.roomType && this.reservationData.checkIn && this.reservationData.checkOut) {
        this.bookingError = 'Please ensure check-in/out dates and room type are selected to calculate the total amount.';
        return;
      }
      const paymentStatusTyped: "Paid" | "Pending" | "Failed" | "Cancelled" =
        this.reservationData.paymentMethod === 'bank_transfer' ? 'Pending' : 'Pending';
      const bookingPayload = {
        name: this.reservationData.name,
        email: this.reservationData.email,
        phone: this.reservationData.phone,
        checkIn: this.reservationData.checkIn,
        checkOut: this.reservationData.checkOut,
        guests: this.reservationData.guests,
        adults: this.reservationData.adults,
        children: this.reservationData.children,
        roomType: this.reservationData.roomType,
        requests: this.reservationData.requests,
        paymentMethod: this.reservationData.paymentMethod as "pay_at_resort" | "bank_transfer",
        totalAmount: this.reservationData.totalAmount,
        numberOfNights: this.reservationData.numberOfNights,
        paymentStatus: paymentStatusTyped
      };
      if (this.isEditMode && this.bookingIdToModify) {
        await this.reservationService.updateReservation(this.bookingIdToModify, bookingPayload as any);
        this.bookingSuccessful = true;
        this.confirmedBookingId = this.bookingIdToModify;
        this.paymentMethodUsed = this.reservationData.paymentMethod;
      } else {
        const docRef = await this.reservationService.addReservation(bookingPayload as any);
        if (docRef && docRef.id) {
          if (this.reservationData.paymentMethod === 'bank_transfer') {
            this.bookingSuccessful = false;
            this.confirmedBookingId = docRef.id;
            this.paymentMethodUsed = this.reservationData.paymentMethod;
            this.showBankTransferInstructions = true; // show bank transfer UI
            // Do NOT set bookingError here
          } else {
            this.bookingSuccessful = true;
            this.confirmedBookingId = docRef.id;
            this.paymentMethodUsed = this.reservationData.paymentMethod;
          }
        }
      }
      if (this.bookingSuccessful) {
        if (!this.isEditMode) {
          this.reservationData = {
            name: '',
            email: '',
            phone: '',
            checkIn: '',
            checkOut: '',
            guests: 1,
            adults: 1,
            children: 0,
            roomType: '',
            requests: '',
            paymentMethod: 'pay_at_resort',
            totalAmount: 0,
            numberOfNights: 0
          };
          this.onReservationDataChange();
        }
      }
    } catch (err) {
      const action = this.isEditMode ? 'updating' : 'submitting';
      this.bookingError = `Failed to ${action} reservation: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  async submitReferenceNumber() {
    if (!this.referenceNumber || !this.confirmedBookingId) return;
    await this.reservationService.updateReservation(this.confirmedBookingId, {
      paymentStatus: 'Pending',
      referenceNumber: this.referenceNumber
    });
    this.referenceNumberSubmitted = true;
  }

  onReservationDataChange() {
    this.calculateTotalAmount();
    this.updateSelectedRoomImage();
    console.log('Reservation data changed:', this.reservationData);
  }

  updateSelectedRoomImage() {
    const selectedRoom = this.roomTypes.find(room => room.value === this.reservationData.roomType);
    if (selectedRoom && selectedRoom.imageUrl) {
      this.selectedRoomImageUrl = selectedRoom.imageUrl;
    } else {
      this.selectedRoomImageUrl = 'assets/images/resort.JPG'; 
    }
  }
  calculateTotalAmount() {
    const selectedRoom = this.roomTypes.find(room => room.value === this.reservationData.roomType);
    if (selectedRoom && this.reservationData.checkIn && this.reservationData.checkOut) {
      const checkInDate = new Date(this.reservationData.checkIn);
      const checkOutDate = new Date(this.reservationData.checkOut);
      if (checkOutDate > checkInDate) {
        const timeDifference = checkOutDate.getTime() - checkInDate.getTime();
        const numberOfNights = Math.ceil(timeDifference / (1000 * 3600 * 24));
        this.reservationData.numberOfNights = numberOfNights;
        this.reservationData.totalAmount = selectedRoom.price * numberOfNights;
      } else {
        this.reservationData.numberOfNights = 0;
        this.reservationData.totalAmount = 0; 
      }
    } else {
      this.reservationData.numberOfNights = 0;
      this.reservationData.totalAmount = 0;
    }
  }
  startNewBooking() {
    this.bookingSuccessful = false;
    this.confirmedBookingId = null;
    this.bookingError = null;
    this.paymentMethodUsed = '';
    this.isEditMode = false; 
    this.bookingIdToModify = null;
    this.showBankTransferInstructions = false;

    this.reservationData = {
      name: '',
      email: '',
      phone: '',
      checkIn: '',
      checkOut: '',
      guests: 1,
      adults: 1,
      children: 0,
      roomType: '',
      requests: '',
      paymentMethod: 'pay_at_resort',
      totalAmount: 0,
      numberOfNights: 0
    };
    this.loadUserData(); 
    this.onReservationDataChange(); 
  }

  isImmediatePaymentMethod(method: string): boolean {
    return method === 'gcash' || method === 'paymaya';
  }

  goToSignIn() {
    this.router.navigate(['/home']);
  }

  showCalendar(mode: 'checkIn' | 'checkOut') {
    this.dateSelectionMode = mode;
    this.showDatePicker = true;
    this.selectedDate = mode === 'checkIn' ? this.reservationData.checkIn : this.reservationData.checkOut;
  }

  onDateSelected(event: any) {
    const selectedDate = new Date(event.detail.value);
    
    if (this.dateSelectionMode === 'checkIn') {
      this.reservationData.checkIn = selectedDate.toISOString();
      this.dateSelectionMode = 'checkOut';
    } else {
      this.reservationData.checkOut = selectedDate.toISOString();
      this.showDatePicker = false; 
    }
    
    this.onReservationDataChange();
  }
}