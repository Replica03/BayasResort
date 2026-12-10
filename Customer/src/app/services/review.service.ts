import { Injectable, Injector, runInInjectionContext } from '@angular/core';
import { AngularFirestore } from '@angular/fire/compat/firestore';
import { AuthService } from '../auth.service';
import { Observable, of, from } from 'rxjs';
import { map, catchError, switchMap } from 'rxjs/operators';
import { Review } from '../models/review.interface';

export interface ResortStats {
  averageRating: number;
  totalReviews: number;
  lastUpdated: any;
}

@Injectable({
  providedIn: 'root'
})
export class ReviewService {
  constructor(
    private firestore: AngularFirestore,
    private authService: AuthService,
    private injector: Injector 
  ) {}

  getReviews(): Observable<Review[]> {
    return runInInjectionContext(this.injector, () => 
      this.firestore.collection<Review>('reviews', 
        ref => ref.orderBy('date', 'desc')
      ).valueChanges({ idField: 'id' })
    );
  }

  getAverageRating(): Observable<{ averageRating: number, totalReviews: number }> {
    return runInInjectionContext(this.injector, () => 
      this.firestore.doc('stats/resort').valueChanges().pipe(
        map(stats => stats as { averageRating: number, totalReviews: number }),
        catchError(error => {
          console.error('Error fetching average rating:', error);
          return of({ averageRating: 0, totalReviews: 0 });
        })
      )
    );
  }

  addReview(reviewData: Omit<Review, 'id'>): Observable<string> {
    return from(this.authService.getCurrentUser()).pipe(
      map(user => {
        let resolvedUserName: string;
        if (user) { 
          resolvedUserName = (reviewData as Review).userName || user.displayName || 'User';
        } else { 
          resolvedUserName = 'Guest User';
        }

        return {
          ...reviewData, 
          userId: user?.uid || 'guest', 
          userName: resolvedUserName,   
          date: new Date().toISOString(),
        };
      }),
      switchMap(review =>
        runInInjectionContext(this.injector, () => 
          from(this.firestore.collection('reviews').add(review))
            .pipe(map(docRef => docRef.id))
        )
      ),
      catchError(error => {
        console.error('Error adding review:', error);
        throw error;
      })
    );
  }

  updateReview(reviewId: string, reviewData: Partial<Review>): Observable<void> {
    return from(this.authService.getCurrentUser()).pipe(
      switchMap(user => {
        if (!user && reviewData.userId !== 'guest') {
          throw new Error('User must be logged in to edit this review');
        }
        return runInInjectionContext(this.injector, () => 
          from(this.firestore.collection('reviews').doc(reviewId).update({
            ...reviewData,
            lastEdited: new Date().toISOString()
          }))
        );
      }),
      catchError(error => {
        console.error('Error updating review:', error);
        throw error;
      })
    );
  }

  deleteReview(reviewId: string): Observable<void> {
    return from(this.authService.getCurrentUser()).pipe(
      switchMap(user => {
        if (!user) {
          throw new Error('User must be logged in to delete a review');
        }
        return runInInjectionContext(this.injector, () => 
          from(this.firestore.collection('reviews').doc(reviewId).delete())
        );
      }),
      catchError(error => {
        console.error('Error deleting review:', error);
        throw error;
      })
    );
  }
}