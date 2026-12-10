import { Component, OnInit } from '@angular/core';
import { collection, getDocs, getFirestore, query, orderBy, limit, addDoc, Timestamp, onSnapshot, DocumentData } from 'firebase/firestore';
import { getApp, initializeApp, getApps } from 'firebase/app';
import { firebaseConfig } from '../../environments/environment';
import { Router } from '@angular/router';
import { LoadingController, AlertController } from '@ionic/angular';

interface Reservation {
  id?: string;
  name: string;
  email: string;
  phone: string;
  roomType: string;
  checkIn: Date;
  checkOut: Date;
  adults: number;
  children: number;
  createdAt: Date;
  updatedAt?: Date;
  paymentStatus?: string;
  totalAmount?: number;
  guests?: number;
  requests?: string;
  paymentMethod?: string;
  internalNotes?: string;
  paymentDate?: Date;
  referenceNumber?: string;
}

interface Notification {
  id: string;
  icon: string;
  color: string;
  title: string;
  time: Date;
  read: boolean;
  type: 'reservation' | 'system';
  reservation?: Reservation;
}

export interface CalendarDay {
  date: Date;
  isToday: boolean;
  isCurrentMonth: boolean;
  reservations: Reservation[];
}

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage implements OnInit {

  stats = {
    reservations: { today: 0, week: 0, allTime: 0 },
    guests: 0,
    rooms: { occupied: 0, available: 0 },
    revenue: { today: 0, month: 0 }
  };
  loading = true;

  recentReservations: Reservation[] = [];
  selectedReservation: Reservation | null = null;
  showReservationModal = false;

  notifications: Notification[] = [];
  showNotificationsModal = false;
  unreadNotifications = 0;
  lastCheckedTime = new Date().getTime();

  currentDate = new Date();
  weeks: CalendarDay[][] = [];
  selectedDay: CalendarDay | null = null;
  showModal = false;
  calendarLoading = false;
  calendarVisible = false;

  showAddReservationModal = false;
  adminReservationData = {
    name: '',
    email: '',
    phone: '',
    roomType: '',
    checkIn: '',
    checkOut: '',
    adults: 1,
    children: 0,
    requests: '',
    paymentMethod: 'pay_at_resort',
    paymentStatus: 'Pending',
    totalAmount: 0,
    internalNotes: ''
  };
  adminRoomTypes = [
    { value: 'single', name: 'Regular Room', price: 1000 },
    { value: 'double', name: 'Suite', price: 2000 },
    { value: 'suite', name: 'Family Room', price: 3500 },
    { value: 'family', name: 'Cottage', price: 600 }
  ];

  dateSelectionMode: 'checkIn' | 'checkOut' | null = null;
  showDatePicker = false;
  selectedDate: string | null = null;
  today = new Date().toISOString();

  constructor(
    private router: Router,
    private loadingCtrl: LoadingController,
    private alertController: AlertController
  ) {
    if (!getApps().length) {
      initializeApp(firebaseConfig);
    }
  }

  async ngOnInit() {
    await this.fetchDashboardData();
    await this.generateCalendar();
    this.setupReservationListener();
  }

  async fetchDashboardData() {
    this.loading = true;
    const app = getApp();
    const db = getFirestore(app);
    const reservationsRef = collection(db, 'reservations');
    const allReservationsSnapshot = await getDocs(reservationsRef);
    const reservations: any[] = [];
    let todayCount = 0, weekCount = 0, allTimeCount = 0, guestCount = 0, revenueToday = 0, revenueMonth = 0;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  
    const TOTAL_ROOMS = 25;
    let occupiedRooms = 0;

    allReservationsSnapshot.forEach(doc => {
      const data = doc.data();
      const reservationItem: any = {
        id: doc.id, 
        ...data 
      };
      const dateFieldsToConvert = ['checkIn', 'checkOut', 'createdAt', 'updatedAt', 'paymentDate'];
      dateFieldsToConvert.forEach(field => {
        const fieldValue = data[field];
        if (fieldValue) {
          if (fieldValue.toDate && typeof fieldValue.toDate === 'function') {
            reservationItem[field] = fieldValue.toDate();
          } else if (typeof fieldValue === 'string' || typeof fieldValue === 'number') {
            const parsedDate = new Date(fieldValue);
            if (!isNaN(parsedDate.getTime())) {
              reservationItem[field] = parsedDate;
            } else {
              reservationItem[field] = null;
            }
          } else if (fieldValue instanceof Date) {
            reservationItem[field] = fieldValue;
          } else {
            reservationItem[field] = null; 
          }
        } else {
          reservationItem[field] = null; 
        }
      });

      reservations.push(reservationItem);

      const createdAtForStats = reservationItem.createdAt instanceof Date ? reservationItem.createdAt : new Date(0);

      allTimeCount++;
      guestCount += Number(reservationItem.guests || 0);

      if (createdAtForStats >= startOfToday) {
        todayCount++;
        revenueToday += Number(reservationItem.totalAmount || 0);
      }
      if (createdAtForStats >= startOfWeek) {
        weekCount++;
      }
      if (createdAtForStats >= startOfMonth) {
        revenueMonth += Number(reservationItem.totalAmount || 0);
      }

      if (reservationItem.paymentStatus !== 'Cancelled') {
        const checkInDate = reservationItem.checkIn;
        const checkOutDate = reservationItem.checkOut;
        if (checkInDate instanceof Date && checkOutDate instanceof Date &&
            !isNaN(checkInDate.getTime()) && !isNaN(checkOutDate.getTime())) {
          if (now >= checkInDate && now <= checkOutDate) {
            occupiedRooms++;
          }
        }
      }
    });
    this.recentReservations = reservations
        .sort((a, b) => {
            const dateA = a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt || 0).getTime();
            const dateB = b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt || 0).getTime();
            return dateB - dateA;
        })
        .slice(0, 5);
        
    this.stats = {
      reservations: { today: todayCount, week: weekCount, allTime: allTimeCount },
      guests: guestCount,
      rooms: { occupied: occupiedRooms, available: TOTAL_ROOMS - occupiedRooms },
      revenue: { today: revenueToday, month: revenueMonth }
    };

    // Initialize notifications
    const dashboardNotification: Notification = {
      id: 'dashboard_loaded',
      icon: 'notifications-outline',
      color: 'primary',
      title: 'Dashboard loaded',
      time: new Date(),
      read: false,
      type: 'system'
    };
    this.notifications = [dashboardNotification];
    this.loading = false;
  }

  async generateCalendar() {
    this.calendarLoading = true;
    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);
    const startDate = new Date(firstDayOfMonth);
    startDate.setDate(firstDayOfMonth.getDate() - firstDayOfMonth.getDay());
    const endDate = new Date(lastDayOfMonth);
    endDate.setDate(lastDayOfMonth.getDate() + (6 - lastDayOfMonth.getDay()));
    const reservationsByDate = await this.fetchReservationsByDate(startDate, endDate);
    const days: CalendarDay[] = [];
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().slice(0, 10);
      days.push({
        date: new Date(d),
        isToday: this.isSameDay(d, new Date()),
        isCurrentMonth: d.getMonth() === month,
        reservations: reservationsByDate[dateStr] || [],
      });
    }
    this.weeks = [];
    for (let i = 0; i < days.length; i += 7) {
      this.weeks.push(days.slice(i, i + 7));
    }
    this.calendarLoading = false;
  }

  async fetchReservationsByDate(start: Date, end: Date): Promise<{ [date: string]: any[] }> {
    const app = getApp();
    const db = getFirestore(app);
    const reservationsRef = collection(db, 'reservations');
    const q = query(
      reservationsRef,
    );
    const snapshot = await getDocs(q);
    const byDate: { [date: string]: any[] } = {};
    snapshot.forEach(doc => {
      const data = doc.data();
      let checkIn: Date;
      if (typeof data['checkIn'] === 'string') {
        checkIn = new Date(data['checkIn']);
      } else if (data['checkIn'] && data['checkIn'].toDate) {
        checkIn = data['checkIn'].toDate();
      } else {
        return;
      }
      if (checkIn >= start && checkIn <= end) {
        const dateStr = checkIn.toISOString().slice(0, 10);
        if (!byDate[dateStr]) byDate[dateStr] = [];
        byDate[dateStr].push(data);
      }
    });
    return byDate;
  }

  prevMonth() {
    this.currentDate = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() - 1, 1);
    this.generateCalendar();
  }

  nextMonth() {
    this.currentDate = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() + 1, 1);
    this.generateCalendar();
  }

  isSameDay(a: Date, b: Date) {
    return a.getFullYear() === b.getFullYear() &&
           a.getMonth() === b.getMonth() &&
           a.getDate() === b.getDate();
  }

  openDay(day: CalendarDay) {
    this.selectedDay = day;
    this.showModal = true;
  }

  closeModal() {
    this.showModal = false;
    this.selectedDay = null;
  }

  addReservation() {
    this.showAddReservationModal = true;
    this.adminReservationData = {
      name: '',
      email: '',
      phone: '',
      roomType: '',
      checkIn: '',
      checkOut: '',
      adults: 1,
      children: 0,
      requests: '',
      paymentMethod: 'pay_at_resort',
      paymentStatus: 'Pending',
      totalAmount: 0,
      internalNotes: ''
    };
  }

  closeAddReservationModal() {
    this.showAddReservationModal = false;
  }

  async submitAdminReservation() {
    try {
      if (!this.adminReservationData.name || !this.adminReservationData.roomType || !this.adminReservationData.checkIn || !this.adminReservationData.checkOut) {
        alert('Please fill in all required fields.');
        return;
      }
      const app = getApp();
      const db = getFirestore(app);
      
      const paymentStatus = this.adminReservationData.paymentStatus || 'Pending';
      const reservation = {
        ...this.adminReservationData,
        checkIn: new Date(this.adminReservationData.checkIn),
        checkOut: new Date(this.adminReservationData.checkOut),
        createdAt: new Date(),
        updatedAt: new Date(),
        paymentStatus,
        guests: (this.adminReservationData.adults || 1) + (this.adminReservationData.children || 0),
        totalAmount: this.adminTotalAmount
      };
      
      await addDoc(collection(db, 'reservations'), reservation);
      this.showAddReservationModal = false;
      await this.fetchDashboardData();
      alert('Reservation added successfully!');
    } catch (err) {
      console.error('Error adding reservation:', err);
      alert('Failed to add reservation. Please try again.');
    }
  }

  manageReservations() {
    this.router.navigate(['/home/reservations']);
  }

  viewCalendar() {
    this.calendarVisible = !this.calendarVisible;
  }
  viewReservation(res: any) {
    this.selectedReservation = res;
    this.showReservationModal = true;
  }
  closeReservationModal() {
    this.showReservationModal = false;
    this.selectedReservation = null;
  }
  goTo(section: string) {
    console.log('Go to section:', section);
  }



  async logout() {
    const loading = await this.loadingCtrl.create({
      message: 'Signing out...',
      spinner: 'crescent',
      duration: 1500,
      cssClass: 'signout-loading'
    });
    await loading.present();
    setTimeout(async () => {
      await loading.dismiss();
      this.router.navigate(['/log-in'], { replaceUrl: true });
    }, 1200);
  }
  goBack() {
    window.history.back();
  }

  get adminSelectedRoomName(): string {
    const selected = this.adminRoomTypes.find(r => r.value === this.adminReservationData.roomType);
    return selected ? selected.name : '';
  }
  get adminSelectedRoomPrice(): number {
    const selected = this.adminRoomTypes.find(r => r.value === this.adminReservationData.roomType);
    return selected ? selected.price : 0;
  }
  get adminNumberOfNights(): number {
    if (this.adminReservationData.checkIn && this.adminReservationData.checkOut) {
      const checkIn = new Date(this.adminReservationData.checkIn);
      const checkOut = new Date(this.adminReservationData.checkOut);
      if (checkOut > checkIn) {
        return Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 3600 * 24));
      }
    }
    return 0;
  }
  get adminTotalAmount(): number {
    return this.adminSelectedRoomPrice * this.adminNumberOfNights;
  }

  onAdminReservationChange() {
    this.adminReservationData.totalAmount = this.adminTotalAmount;
  }

  showCalendar(mode: 'checkIn' | 'checkOut') {
    if (mode === 'checkOut' && !this.adminReservationData.checkIn) {
      mode = 'checkIn';
    }
    
    this.dateSelectionMode = mode;
    this.showDatePicker = true;
    this.selectedDate = mode === 'checkIn' ? this.adminReservationData.checkIn : this.adminReservationData.checkOut;
  }

  onDateSelected(event: any) {
    const selectedDate = new Date(event.detail.value);
    
    if (this.dateSelectionMode === 'checkIn') {
      if (this.adminReservationData.checkOut) {
        const checkOut = new Date(this.adminReservationData.checkOut);
        if (checkOut <= selectedDate) {
          this.adminReservationData.checkOut = '';
        }
      }
      
      this.adminReservationData.checkIn = selectedDate.toISOString();
      
      // Automatically switch to check-out selection
      setTimeout(() => {
        this.dateSelectionMode = 'checkOut';
        // Update the min date for check-out selection
        this.selectedDate = this.adminReservationData.checkOut || selectedDate.toISOString();
      }, 300);
    } else {
      this.adminReservationData.checkOut = selectedDate.toISOString();
      this.showDatePicker = false; // Hide calendar after selecting check-out
      
      // Reset selection mode after both dates are selected
      setTimeout(() => {
        this.dateSelectionMode = null;
      }, 300);
    }
    
    this.onAdminReservationChange();
  }

  private setupReservationListener() {
    const app = getApp();
    const db = getFirestore(app);
    const reservationsRef = collection(db, 'reservations');
    
    onSnapshot(reservationsRef, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const reservationData = change.doc.data();
          const timestamp = reservationData['createdAt']?.toDate?.() || new Date();
          
          // Only show notifications for new reservations
          if (timestamp.getTime() > this.lastCheckedTime) {
            const reservation: Reservation = {
              id: change.doc.id,
              name: reservationData['name'] || 'Guest',
              email: reservationData['email'] || '',
              phone: reservationData['phone'] || '',
              roomType: reservationData['roomType'] || '',
              checkIn: reservationData['checkIn'] || '',
              checkOut: reservationData['checkOut'] || '',
              adults: reservationData['adults'] || 1,
              children: reservationData['children'] || 0,
              createdAt: timestamp,
              paymentStatus: reservationData['paymentStatus'],
              totalAmount: reservationData['totalAmount'],
              guests: reservationData['guests'],
              requests: reservationData['requests'],
              paymentMethod: reservationData['paymentMethod'],
              internalNotes: reservationData['internalNotes']
            };

            const notification: Notification = {
              id: `new_reservation_${change.doc.id}`,
              icon: 'bed-outline',
              color: 'primary',
              type: 'reservation',
              title: `New reservation: ${reservation.name}`,
              time: timestamp,
              read: false,
              reservation: reservation
            };

            this.notifications.unshift(notification);
            this.unreadNotifications++;
          }
        }
      });
    });
  }

  async openNotifications() {
    this.showNotificationsModal = true;
    // Mark all notifications as read
    this.notifications = this.notifications.map(n => ({
      ...n,
      read: true
    }));
    this.unreadNotifications = 0;
    this.lastCheckedTime = new Date().getTime();
  }

  closeNotificationsModal() {
    this.showNotificationsModal = false;
  }

  viewNotificationDetails(notification: Notification) {
    if (notification.reservation) {
      this.viewReservation(notification.reservation);
      this.closeNotificationsModal();
    }
  }

  // Helper methods
  calculateNights(checkIn: any, checkOut: any): number {
    if (!checkIn || !checkOut) return 0;
    
    // Convert to Date objects if they aren't already
    const checkInDate = checkIn instanceof Date ? checkIn : new Date(checkIn);
    const checkOutDate = checkOut instanceof Date ? checkOut : new Date(checkOut);
    
    // Validate the dates
    if (isNaN(checkInDate.getTime()) || isNaN(checkOutDate.getTime())) {
      return 0;
    }
    
    return Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24));
  }

  getGuestCount(reservation: Reservation): number {
    return reservation.guests || (reservation.adults + (reservation.children || 0));
  }

  async openProfilePopover(event: any) {
    const alert = await this.alertController.create({
      header: 'Profile Options',
      buttons: [
        {
          text: 'Logout',
          handler: () => {
            this.logout();
          }
        },
        {
          text: 'Cancel',
          role: 'cancel',
          cssClass: 'secondary',
        }
      ]
    });
    await alert.present();
  }
}
