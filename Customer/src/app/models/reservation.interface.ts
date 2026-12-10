export interface Reservation {
  id: string; 
  userId: string; 
  username: string; 
  name: string; 
  email: string;
  phone: string;
  checkIn: string; 
  checkOut: string; 
  guests: number;
  adults: number;
  children: number;
  roomType: string;
  requests?: string; 
  paymentMethod: 'bank_transfer' | 'pay_at_resort';
  totalAmount: number;
  numberOfNights: number;
  paymentStatus: 'Paid' | 'Pending' | 'Failed' | 'Cancelled' | 'Refunded'; 
  status: 'Confirmed' | 'Cancelled' | 'Completed' | 'Pending'; 
  createdAt: string; 
  updatedAt: string; 
  bookingConfirmationId?: string; 
  referenceNumber?: string;
}
