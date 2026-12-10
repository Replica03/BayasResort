import * as functions from 'firebase-functions/v1';
import * as admin from 'firebase-admin';

// Get reference to Firestore database
const db = admin.firestore();

interface ReviewData {
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  date: string;
}

/** Function that triggers when a new review is created */
export const onReviewCreated = functions.firestore
  .document('reviews/{reviewId}')
  .onCreate(async (snapshot: functions.firestore.QueryDocumentSnapshot, context: functions.EventContext) => {
    try {
      const reviewData = snapshot.data() as ReviewData;
      console.log(`New review created with ID: ${context.params.reviewId}`);
      
      // Validate review data
      if (!reviewData.rating || reviewData.rating < 1 || reviewData.rating > 5) {
        console.error('Invalid review data:', reviewData);
        // Throw an error for Firebase to catch
        throw new functions.https.HttpsError('invalid-argument', 'Review rating must be between 1 and 5.');
      }
      
      // Optionally, you can return a promise that resolves to null or some other value
      // if you need to signal success explicitly and don't want to rely on the absence of an error.
      return null; 
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('Error processing new review:', errorMessage);
      // Re-throw the error or throw a new HttpsError for client-callable functions,
      // or just let Firebase handle logging for background functions.
      if (error instanceof functions.https.HttpsError) {
        throw error;
      }
      throw new functions.https.HttpsError('internal', `Error processing new review: ${errorMessage}`);
    }
  });

/** Function to calculate and update average rating when reviews change */
export const updateAverageRating = functions.firestore
  .document('reviews/{reviewId}')
  .onWrite(async (change: functions.Change<functions.firestore.DocumentSnapshot>, context: functions.EventContext) => {
    const statsRef = db.collection('stats').doc('resort');

    try {
      await db.runTransaction(async (transaction) => {
        const statsDoc = await transaction.get(statsRef);
        
        let currentTotalRatingSum = 0;
        let currentTotalReviewsCount = 0;

        if (statsDoc.exists) {
          currentTotalRatingSum = (statsDoc.data()?.totalRatingSum as number) || 0;
          currentTotalReviewsCount = (statsDoc.data()?.totalReviewsCount as number) || 0;
        }

        let newTotalRatingSum = currentTotalRatingSum;
        let newTotalReviewsCount = currentTotalReviewsCount;

        // Review created
        if (!change.before.exists && change.after.exists) {
          const newReview = change.after.data() as ReviewData;
          newTotalRatingSum += newReview.rating;
          newTotalReviewsCount += 1;
        } 
        // Review deleted
        else if (change.before.exists && !change.after.exists) {
          const oldReview = change.before.data() as ReviewData;
          newTotalRatingSum -= oldReview.rating;
          newTotalReviewsCount -= 1;
        } 
        // Review updated
        else if (change.before.exists && change.after.exists) {
          const oldReview = change.before.data() as ReviewData;
          const newReview = change.after.data() as ReviewData;
          newTotalRatingSum += (newReview.rating - oldReview.rating);
          // totalReviewsCount does not change on update
        }

        // Ensure counts are not negative
        newTotalReviewsCount = Math.max(0, newTotalReviewsCount);
        if (newTotalReviewsCount === 0) {
            newTotalRatingSum = 0; // Reset sum if no reviews
        }
        
        const newAverageRating = newTotalReviewsCount > 0 ? newTotalRatingSum / newTotalReviewsCount : 0;

        transaction.set(statsRef, {
          totalRatingSum: newTotalRatingSum,
          totalReviewsCount: newTotalReviewsCount,
          averageRating: newAverageRating, // Store the calculated average directly
          lastUpdated: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      });

      console.log(`Successfully updated resort stats. New average rating: ${await (await statsRef.get()).data()?.averageRating}`);
      return null; // Indicate success
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('Error updating average rating:', errorMessage);
      // For background functions, throwing an error is often sufficient for Firebase to log and retry if configured.
      throw new Error(`Transaction failed for updating average rating: ${errorMessage}`);
    }
  });
