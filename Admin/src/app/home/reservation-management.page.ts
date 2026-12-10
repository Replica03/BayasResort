import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { IonicModule, AlertController, LoadingController, ModalController } from '@ionic/angular'; // Added AlertController, LoadingController, ModalController
import { collection, getDocs, getFirestore, doc, updateDoc, deleteDoc, Timestamp, query, orderBy, where } from 'firebase/firestore'; // Firebase imports
import { getApp } from 'firebase/app'; // Firebase imports

@Component({
  selector: 'app-reservation-management',
  templateUrl: './reservation-management.page.html',
  styleUrls: ['./reservation-management.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, FormsModule, ReactiveFormsModule]
})
export class ReservationManagementPage implements OnInit {
  reservations: any[] = [];
  filteredReservations: any[] = [];
  loading = true;
  filterForm: FormGroup;
  detailsOpen = false;
  selectedReservation: any = null;
  editMode = false;

  // Store original dates for comparison or reset if needed during edit
  originalCheckIn: any; 
  originalCheckOut: any;

  constructor(
    private fb: FormBuilder,
    private alertCtrl: AlertController,
    private loadingCtrl: LoadingController
    // private modalCtrl: ModalController // Not used in current HTML structure, can be removed if not needed for other modals
  ) {
    this.filterForm = this.fb.group({
      name: [''],
      roomType: [''],
      paymentStatus: [''],
      // Date filtering can be complex with Firestore, consider if needed or simplify
      // dateFrom: [''], 
      // dateTo: [''],
    });
  }

  ngOnInit() {
    this.fetchReservations();
    this.filterForm.valueChanges.subscribe(() => {
      this.applyFilters();
    });
  }

  async fetchReservations(showLoader: boolean = true) {
    if (showLoader) {
      this.loading = true;
    }
    const loading = await this.loadingCtrl.create({ message: 'Fetching reservations...' });
    if (showLoader) {
      await loading.present();
    }

    try {
      const app = getApp();
      const db = getFirestore(app);
      const reservationsRef = collection(db, 'reservations');
      // Example: Order by check-in date descending
      const q = query(reservationsRef, orderBy('checkIn', 'desc')); 
      const snapshot = await getDocs(q);
      
      this.reservations = snapshot.docs.map(doc => {
        const data = doc.data();
        // Convert Firestore Timestamps to ISO strings for ion-datetime compatibility
        // and JS Date objects for other manipulations if needed.
        const checkIn = data['checkIn']?.toDate ? data['checkIn'].toDate().toISOString() : data['checkIn'];
        const checkOut = data['checkOut']?.toDate ? data['checkOut'].toDate().toISOString() : data['checkOut'];
        const createdAt = data['createdAt']?.toDate ? data['createdAt'].toDate() : (data['createdAt'] ? new Date(data['createdAt']) : null);

        return { 
          id: doc.id, 
          confirmedBookingId: doc.id, // Ensure confirmedBookingId is mapped from the document ID
          ...data, 
          checkIn, 
          checkOut,
          createdAt 
        };
      });
      this.applyFilters(); // Apply initial filters (if any) or show all
      // this.updateStats(); // Re-enable if stats are needed
    } catch (error) {
      console.error('Error fetching reservations:', error);
      this.showAlert('Error', 'Could not load reservations. Please try again.');
    } finally {
      if (showLoader) {
        this.loading = false;
        await loading.dismiss();
      }
    }
  }

  async refresh() {
    await this.fetchReservations(true);
  }

  applyFilters() {
    let filtered = [...this.reservations];
    const { name, roomType, paymentStatus } = this.filterForm.value;

    if (name) {
      filtered = filtered.filter(r => r.name && r.name.toLowerCase().includes(name.toLowerCase()));
    }
    if (roomType) {
      filtered = filtered.filter(r => r.roomType === roomType);
    }
    if (paymentStatus) {
      filtered = filtered.filter(r => r.paymentStatus === paymentStatus);
    }
    // Add date filtering here if re-enabled
    this.filteredReservations = filtered;
  }

  // updateStats() { // Re-enable and adjust if stats display is desired
  //   this.stats.total = this.reservations.length;
  //   this.stats.upcoming = this.reservations.filter(r => r.checkIn && new Date(r.checkIn) > new Date()).length;
  //   this.stats.pending = this.reservations.filter(r => r.paymentStatus === 'Pending').length;
  //   this.stats.revenue = this.reservations
  //     .filter(r => r.paymentStatus === 'Paid')
  //     .reduce((sum, r) => sum + (Number(r.totalAmount) || 0), 0);
  // }

  openDetails(reservation: any) {
    // Create a deep copy for editing to avoid modifying the original object in the list
    this.selectedReservation = JSON.parse(JSON.stringify(reservation)); 
    
    // Store original dates if they are already ISO strings from Firestore conversion
    this.originalCheckIn = this.selectedReservation.checkIn;
    this.originalCheckOut = this.selectedReservation.checkOut;

    this.detailsOpen = true;
    this.editMode = false;
  }

  closeDetails() {
    this.detailsOpen = false;
    this.selectedReservation = null;
    this.editMode = false;
  }

  cancelEdit() {
    this.editMode = false;
    // If you want to revert changes, re-fetch or use the original stored values
    // For simplicity, we'll just close edit mode. A more robust revert might be needed.
    // Example: find the original from the list again
    const originalRes = this.reservations.find(r => r.id === this.selectedReservation.id);
    if (originalRes) {
        this.selectedReservation = JSON.parse(JSON.stringify(originalRes));
        this.originalCheckIn = this.selectedReservation.checkIn;
        this.originalCheckOut = this.selectedReservation.checkOut;
    }
  }

  async saveDetails() {
    if (!this.selectedReservation || !this.selectedReservation.id) {
      this.showAlert('Error', 'No reservation selected or reservation ID is missing.');
      return;
    }

    const loading = await this.loadingCtrl.create({ message: 'Saving changes...' });
    await loading.present();

    try {
      const app = getApp();
      const db = getFirestore(app);
      const reservationRef = doc(db, 'reservations', this.selectedReservation.id);
      
      // Prepare data for Firestore. Convert ISO date strings back to JS Date objects or Timestamps.
      // Firestore SDK v9+ generally handles JS Date objects well for Timestamp fields.
      const dataToUpdate = { ...this.selectedReservation };
      delete dataToUpdate.id; // Do not save the ID as a field in the document

      if (dataToUpdate.checkIn) {
        dataToUpdate.checkIn = new Date(dataToUpdate.checkIn);
      }
      if (dataToUpdate.checkOut) {
        dataToUpdate.checkOut = new Date(dataToUpdate.checkOut);
      }
      // Ensure createdAt is not overwritten if it exists, or set if new (though this is for updates)
      // dataToUpdate.updatedAt = Timestamp.now(); // Good practice to add an updatedAt field

      await updateDoc(reservationRef, dataToUpdate);
      
      this.showSuccess('Reservation updated successfully!');
      this.editMode = false;
      // this.detailsOpen = false; // Optionally close modal on save
      await this.fetchReservations(false); // Refresh list without full page loader
    } catch (error) {
      console.error('Error updating reservation:', error);
      this.showError('Failed to update reservation. Please try again.');
    } finally {
      await loading.dismiss();
    }
  }

  async confirmDelete(reservation: any) {
    const alert = await this.alertCtrl.create({
      header: 'Confirm Delete',
      message: `Are you sure you want to delete the reservation for ${reservation.name}? This action cannot be undone.`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel',
          cssClass: 'secondary',
        }, {
          text: 'Delete',
          cssClass: 'danger',
          handler: () => {
            this.deleteReservation(reservation);
          }
        }
      ]
    });
    await alert.present();
  }

  async deleteReservation(reservation: any) {
    if (!reservation || !reservation.id) {
      this.showAlert('Error', 'Cannot delete: Reservation ID is missing.');
      return;
    }
    const loading = await this.loadingCtrl.create({ message: 'Deleting reservation...' });
    await loading.present();

    try {
      const app = getApp();
      const db = getFirestore(app);
      const reservationRef = doc(db, 'reservations', reservation.id);
      await deleteDoc(reservationRef);
      
      this.showSuccess('Reservation deleted successfully!');
      this.closeDetails(); // Close modal if open
      await this.fetchReservations(false); // Refresh list
    } catch (error) {
      console.error('Error deleting reservation:', error);
      this.showError('Failed to delete reservation. Please try again.');
    } finally {
      await loading.dismiss();
    }
  }

  async showAlert(header: string, message: string) {
    const alert = await this.alertCtrl.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  async showSuccess(message: string) {
    const toast = await this.alertCtrl.create({ // Using alert for now, ToastController can be used for less intrusive messages
        header: 'Success',
        message: message,
        buttons: ['OK'],
        // duration: 2000 // For ToastController
    });
    await toast.present();
  }
  async showError(message: string) {
    const toast = await this.alertCtrl.create({
        header: 'Error',
        message: message,
        buttons: ['OK'],
        // duration: 3000 // For ToastController
    });
    await toast.present();
  }
}
