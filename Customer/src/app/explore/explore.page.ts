import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { NavController, IonicModule, AlertController, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../header.component';
import { ReviewService } from '../services/review.service';
import { Review } from '../models/review.interface';
import { ResortStats } from '../services/review.service';

@Component({
  selector: 'app-explore',
  templateUrl: './explore.page.html',
  styleUrls: ['./explore.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule, HeaderComponent]
})
export class ExplorePage implements OnInit {
  slideOpts = {
    slidesPerView: 'auto',
    spaceBetween: 10,
    freeMode: true
  };

  currentDateTime: string = '2025-05-13 10:44:28';
  userDisplayName: string = 'Guest';
  isLoggedIn: boolean = false;
  currentUser: any = null;
  
  newReview = {
    rating: 5,
    comment: ''
  };

  resortStats = {
    averageRating: 0,
    totalReviews: 0
  };
  

  ratingFilter: string = 'all';
  filteredReviews: Review[] = [];

  featuredPools = [
    {
      name: 'Infinity Pool',
      image: 'assets/images/pool.jpg'
    },
    {
      name: 'Cafe',
      image: 'assets/images/coffee.jpg'
    },
    {
      name: 'Kids Pool',
      image: 'assets/images/pool2.jpg'
    }
  ];

  amenities = [
    { name: 'Free WiFi', icon: 'wifi' },
    { name: 'Swimming Pool', icon: 'water' },
    { name: 'Café', icon: 'cafe' },
    { name: 'Parking', icon: 'car' },
    { name: 'Air Conditioning', icon: 'snow' },
    { name: 'Breakfast', icon: 'restaurant' }
  ];

  // Firebase reviews
  guestReviews: Review[] = [];
  editingReview: Review | null = null;

  get canWriteReview(): boolean {
    if (!this.isLoggedIn) {
      return false; 
    }
    if (this.editingReview) {
      return true; 
    }
    return !this.guestReviews.some(review => review.userId === this.currentUser?.uid);
  }

  constructor(
    private navCtrl: NavController,
    private router: Router,
    private authService: AuthService,
    private reviewService: ReviewService,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController,
    private cdr: ChangeDetectorRef 
  ) {}

  async ngOnInit() {
    console.log('ExplorePage: ngOnInit');
    
    this.authService.authState.subscribe((user) => {
      this.isLoggedIn = !!user;
      this.currentUser = user;
      
      if (user) {
        this.userDisplayName = user.displayName || user.email?.split('@')[0] || 'User';
      } else {
        this.userDisplayName = 'Guest';
      }
    });
    
    this.loadReviews();
  }

  loadReviews() {
    this.reviewService.getReviews().subscribe(reviews => {
      this.guestReviews = reviews;
      this.filterReviews();
      console.log('Loaded reviews:', reviews);
      this.cdr.detectChanges(); 
    });
    
    this.reviewService.getAverageRating().subscribe(stats => {
      if (stats) {
        this.resortStats = stats;
        console.log('Resort stats:', stats);
        this.cdr.detectChanges(); 
      }
    });
  }
  
  filterReviews() {
    if (this.ratingFilter === 'all') {
      this.filteredReviews = [...this.guestReviews];
    } else if (this.ratingFilter === '1-2') {
      this.filteredReviews = this.guestReviews.filter(review => review.rating >= 1 && review.rating <= 2);
    } else {
      const ratingValue = parseInt(this.ratingFilter, 10);
      if (!isNaN(ratingValue)) {
        this.filteredReviews = this.guestReviews.filter(review => review.rating === ratingValue);
      } else {
        this.filteredReviews = [...this.guestReviews];
      }
    }
    this.cdr.detectChanges(); 
  }

  setRating(rating: number) {
    this.newReview.rating = rating;
  }

  cancelEdit() {
    this.editingReview = null;
    this.newReview = { rating: 5, comment: '' };
  }

  async submitReview() {
    if (!this.newReview.comment.trim()) {
      const toast = await this.toastCtrl.create({
        message: 'Please enter your review comment',
        duration: 2000,
        position: 'bottom',
        color: 'warning'
      });
      await toast.present();
      return;
    }

    if (!this.editingReview && this.currentUser && this.guestReviews.some(review => review.userId === this.currentUser.uid)) {
      const toast = await this.toastCtrl.create({
        message: 'You have already submitted a review. You can edit your existing review.',
        duration: 3000,
        position: 'bottom',
        color: 'warning'
      });
      await toast.present();
      return;
    }

    try {

      if (this.editingReview && this.editingReview.id) { 
        const reviewUpdateData: Partial<Omit<Review, 'id'>> = {
          rating: this.newReview.rating,
          comment: this.newReview.comment,
        };
        this.reviewService.updateReview(this.editingReview.id, reviewUpdateData).subscribe({
          next: async () => {
            const toast = await this.toastCtrl.create({
              message: 'Review updated successfully',
              duration: 2000,
              position: 'bottom',
              color: 'success'
            });
            await toast.present();
            this.editingReview = null;
            this.newReview = { rating: 5, comment: '' }; 
            this.loadReviews(); 
          },
          error: async (error) => {
            console.error('Error updating review:', error);
            const toast = await this.toastCtrl.create({
              message: 'Failed to update review',
              duration: 2000,
              position: 'bottom',
              color: 'danger'
            });
            await toast.present();
          }
        });
        return;
      }
      
      const reviewData: Omit<Review, 'id' | 'userId' | 'userName' | 'date'> & { userId?: string; userName?: string; date?: string } = {
        rating: this.newReview.rating,
        comment: this.newReview.comment,
        avatar: 'assets/images/default-profile.png' 
      };
           if (this.currentUser && this.currentUser.uid) {
        reviewData.userId = this.currentUser.uid;
        reviewData.userName = this.currentUser.displayName || this.currentUser.email?.split('@')[0] || 'User';
      }

      this.reviewService.addReview(reviewData as Omit<Review, 'id'>).subscribe({
        next: async (reviewId) => {
          console.log('Review added with ID:', reviewId);
          this.newReview = {
            rating: 5,
            comment: ''
          };

          const toast = await this.toastCtrl.create({
            message: 'Your review has been submitted',
            duration: 2000,
            position: 'bottom',
            color: 'success'
          });
          await toast.present();
          this.loadReviews(); 
        },
        error: async (error) => {
          console.error('Error submitting review:', error);
          const toast = await this.toastCtrl.create({
            message: 'Failed to submit review',
            duration: 2000,
            position: 'bottom',
            color: 'danger'
          });
          await toast.present();
        }
      });

    } catch (error) { 
      console.error('Error in submitReview try-catch block:', error);
      const toast = await this.toastCtrl.create({
        message: 'An unexpected error occurred',
        duration: 2000,
        position: 'bottom',
        color: 'danger'
      });
      await toast.present();
    }
  }
  async showLoginAlert() {
    const alert = await this.alertCtrl.create({
      header: 'Sign In Required',
      message: 'You need to sign in to submit a review',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Sign In',
          handler: () => {
            this.router.navigate(['/auth']);
          }
        }
      ]
    });
    await alert.present();
  }

  isUserReview(review: Review): boolean {
    return this.currentUser && review.userId === this.currentUser.uid;
  }

  async editReview(review: Review) {
    if (!this.isLoggedIn || (this.currentUser && this.currentUser.uid !== review.userId)) {
      const toast = await this.toastCtrl.create({
        message: 'You can only edit your own reviews.',
        duration: 2000,
        position: 'bottom',
        color: 'warning'
      });
      await toast.present();
      return;
    }
    this.editingReview = review;
    this.newReview.rating = review.rating;
    this.newReview.comment = review.comment;
  }

  async deleteReview(reviewId: string) {
    const reviewToDelete = this.guestReviews.find(r => r.id === reviewId);
    if (!this.isLoggedIn || (this.currentUser && reviewToDelete && this.currentUser.uid !== reviewToDelete.userId)) {
       const toast = await this.toastCtrl.create({
        message: 'You can only delete your own reviews.',
        duration: 2000,
        position: 'bottom',
        color: 'warning'
      });
      await toast.present();
      return;
    }

    const alert = await this.alertCtrl.create({
      header: 'Confirm Delete',
      message: 'Are you sure you want to delete this review?',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          handler: () => {
            this.reviewService.deleteReview(reviewId).subscribe({
              next: async () => {
                const toast = await this.toastCtrl.create({
                  message: 'Review deleted successfully',
                  duration: 2000,
                  position: 'bottom',
                  color: 'success'
                });
                await toast.present();
              },
              error: async (error) => {
                console.error('Error deleting review:', error);
                const toast = await this.toastCtrl.create({
                  message: 'Failed to delete review',
                  duration: 2000,
                  position: 'bottom',
                  color: 'danger'
                });
                await toast.present();
              }
            });
          }
        }
      ]
    });
    await alert.present();
  }
  
  goBack() {
    this.navCtrl.back();
  }

  onSearch(event: any) {
    const searchTerm = event.detail.value;
    console.log('Searching for:', searchTerm);
  }

  onCategorySelect(category: any) {
    console.log('Selected category:', category);
  }

  onItemSelect(item: any) {
    console.log('Selected item:', item);
  }

  async signOut() {
    try {
      await this.authService.signOut();
      await this.router.navigate(['/auth']);
    } catch (error) {
      console.error('Error signing out:', error);
    }
  }

  goToReservation() {
    this.router.navigate(['/tabs/reservation']);
  }
}