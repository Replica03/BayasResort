import { Injectable, EnvironmentInjector, inject, runInInjectionContext } from '@angular/core';
import { AngularFirestore, AngularFirestoreCollection, DocumentReference } from '@angular/fire/compat/firestore';
import { AuthService } from '../auth.service';
import { map } from 'rxjs/operators';
import { Reservation } from '../models/reservation.interface';

@Injectable({ providedIn: 'root' })
export class ReservationService {
  private reservationsCollectionRef: AngularFirestoreCollection<Reservation>;
  private environmentInjector = inject(EnvironmentInjector);

  constructor(
    private firestore: AngularFirestore, 
    private authService: AuthService,

  ) {
    this.reservationsCollectionRef = this.firestore.collection<Reservation>('reservations');
  }

  async addReservation(reservationData: Omit<Reservation, 'id' | 'userId' | 'username' | 'createdAt' | 'updatedAt' | 'status'>): Promise<DocumentReference<Reservation>> {
    const user = await this.authService.getCurrentUser();
    if (!user || !user.uid) {
      console.error('User not authenticated or UID missing. Cannot add reservation.');
      throw new Error('User not authenticated or UID missing. Cannot add reservation.');
    }
    const newReservation: Omit<Reservation, 'id'> = {
      ...reservationData,
      userId: user.uid,
      username: user.displayName || user.email || 'Unknown User',
      status: 'Confirmed', // Default status
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    return this.reservationsCollectionRef.add(newReservation as Reservation);
  }

  async getBookingById(bookingId: string): Promise<Reservation | undefined> {
    try {
      const doc = await this.reservationsCollectionRef.doc(bookingId).get().toPromise();
      if (doc && doc.exists) {
        return { ...(doc.data() as Reservation), id: doc.id } as Reservation;
      } else {
        console.log('No such booking found for ID:', bookingId);
        return undefined;
      }
    } catch (error) {
      console.error('Error fetching booking by ID:', bookingId, error);
      throw error; 
    }
  }

  async updateReservation(bookingId: string, data: Partial<Reservation>): Promise<void> {
    const user = await this.authService.getCurrentUser();
    if (!user || !user.uid) {
      console.error('User not authenticated or UID missing. Cannot update reservation.');
      throw new Error('User not authenticated or UID missing. Cannot update reservation.');
    }
    const updateData = {
      ...data,
      updatedAt: new Date().toISOString(),
    };
    return this.reservationsCollectionRef.doc(bookingId).update(updateData);
  }

  async getUserBookings(userId: string): Promise<Reservation[]> {
    console.log('ReservationService: getUserBookings called with userId:', userId);
    try {
      const snapshot = await this.reservationsCollectionRef.ref.where('userId', '==', userId).get();
      console.log('ReservationService: Firestore snapshot docs count:', snapshot.docs.length);
      const bookings = snapshot.docs.map(doc => {
        const data = doc.data() as Reservation; 
        const id = doc.id; 
        console.log('ReservationService: Mapping doc id:', id, 'data:', data);
        return { ...data, id: id } as Reservation;
      });
      console.log('ReservationService: Mapped bookings:', bookings);
      return bookings || [];
    } catch (error) {
      console.error('ReservationService: Error in getUserBookings:', error);
      return []; 
    }
  }

  async getAllReservations(): Promise<Reservation[]> {
    const snapshot = await this.reservationsCollectionRef.get().toPromise();
    return snapshot ? snapshot.docs.map(doc => ({ ...(doc.data() as Reservation), id: doc.id } as Reservation)) : [];
  }

  async addReservationWithId(id: string, reservationData: Partial<Reservation>): Promise<void> {
    const user = await this.authService.getCurrentUser();
    if (!user || !user.uid) {
      console.error('User not authenticated or UID missing. Cannot add reservation.');
      throw new Error('User not authenticated or UID missing. Cannot add reservation.');
    }
    const reservation: Partial<Reservation> = {
      ...reservationData,
      userId: user.uid,
      username: user.displayName || user.email || 'Unknown User',
      updatedAt: new Date().toISOString(),
    };
    return this.reservationsCollectionRef.doc(id).set(reservation as Reservation, { merge: true }); 
  }

  async updateReservationPaymentStatus(reservationId: string, paymentStatus: 'Paid' | 'Failed' | 'Pending' | 'Cancelled'): Promise<void> {
    console.log(`Attempting to update payment status for ${reservationId} to ${paymentStatus}`);
    try {
      await this.environmentInjector.runInContext(async () => {
        const firestore = this.environmentInjector.get(AngularFirestore);
        const reservationDoc = firestore.collection<Reservation>('reservations').doc(reservationId);
        await reservationDoc.update({ paymentStatus: paymentStatus, updatedAt: new Date().toISOString() });
        console.log(`Successfully updated payment status for reservation ${reservationId} to ${paymentStatus}`);
      });
    } catch (error) {
      console.error(`Failed to update payment status for reservation ${reservationId}:`, error);
      throw error;
    }
  }

  async initiatePaypalPaymentProcess(reservationId: string, amount: number): Promise<string> {
    // Method removed: PayPal is no longer supported
    throw new Error('PayPal payment is not supported.');
  }

  async cancelReservation(reservationId: string): Promise<void> {
    return this.environmentInjector.runInContext(async () => {
      const firestore = this.environmentInjector.get(AngularFirestore);
      const reservationDoc = firestore.collection<Reservation>('reservations').doc(reservationId);
      try {
        await reservationDoc.update({ 
          status: 'Cancelled', 
          paymentStatus: 'Cancelled',
          updatedAt: new Date().toISOString() 
        });
        console.log(`Reservation ${reservationId} successfully cancelled in Firestore.`);
      } catch (error) {
        console.error(`Error cancelling reservation ${reservationId} in Firestore:`, error);
        throw error;
      }
    });
  }
}
