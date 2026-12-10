import { Injectable } from '@angular/core';
import { AngularFireAuth } from '@angular/fire/compat/auth';
import { AngularFirestore } from '@angular/fire/compat/firestore';
import { LoadingController } from '@ionic/angular'; 
import { Router } from '@angular/router'; 
import { firstValueFrom } from 'rxjs'; 

interface UserData {
  phoneNumber?: string;
  address?: string;
  [key: string]: any;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  constructor(
    private afAuth: AngularFireAuth,
    private firestore: AngularFirestore,
    private loadingController: LoadingController, 
    private router: Router 
  ) {}

  async signUp(email: string, password: string, displayName: string) {
    const userCredential = await this.afAuth.createUserWithEmailAndPassword(email, password);
    if (userCredential.user) {
      await userCredential.user.updateProfile({ displayName });
      await userCredential.user.sendEmailVerification();
      await this.initUserData(userCredential.user.uid);
    }
    return userCredential;
  }  private async initUserData(uid: string) {
    const userData: UserData = {
      phoneNumber: '',
      address: ''
    };
    
    return new Promise<void>((resolve, reject) => {
      const docRef = this.firestore.doc(`users/${uid}`);
      docRef.set(userData, { merge: true })
        .then(() => resolve())
        .catch(error => {
          console.error('Error initializing user data:', error);
          reject(error);
        });
    });
  }async getUserData(): Promise<UserData | null> {
    try {
      const user = await this.getCurrentUser();
      if (!user) return null;
      
      const uid = user.uid;
      return new Promise<UserData | null>((resolve, reject) => {
        const docRef = this.firestore.doc<UserData>(`users/${uid}`);
        
        const subscription = docRef.get().subscribe(
          (doc) => {
            subscription.unsubscribe();
            if (doc.exists) {
              resolve(doc.data() as UserData);
            } else {
              resolve(null);
            }
          },
          (err) => {
            subscription.unsubscribe();
            console.error('Error getting document:', err);
            reject(err);
          }
        );
      });
    } catch (error) {
      console.error('Error getting user data:', error);
      return null;
    }
  }
  async updateUserData(data: Partial<UserData>): Promise<void> {
    try {
      const user = await this.getCurrentUser();
      if (!user) throw new Error('No user logged in');

      const uid = user.uid;
      
      return new Promise<void>((resolve, reject) => {
        const docRef = this.firestore.doc(`users/${uid}`);
        docRef.set(data, { merge: true }).then(() => {
          resolve();
        }).catch((error) => {
          console.error('Error updating user data:', error);
          reject(error);
        });
      });
    } catch (error) {
      console.error('Error updating user data:', error);
      throw error;
    }
  }

  signIn(email: string, password: string) {
    return this.afAuth.signInWithEmailAndPassword(email, password);
  }

  resetPassword(email: string) {
    return this.afAuth.sendPasswordResetEmail(email);
  }

  async reloadUser() {
    const user = await this.afAuth.currentUser;
    if (user) {
      await user.reload();
    }
  }

  async isEmailVerified() {
    const user = await this.afAuth.currentUser;
    return !!user && user.emailVerified;
  }

  async getCurrentUser() {
    return this.afAuth.currentUser;
  }

  async signOut() {
    const loading = await this.loadingController.create({
      message: 'Signing out...',
      spinner: 'circles'
    });
    await loading.present();
    try {
      await this.afAuth.signOut();
      this.router.navigate(['/home']);
    } catch (error) {
      console.error('Error signing out:', error);
    } finally {
      await loading.dismiss();
    }
  }

  async isLoggedIn(): Promise<boolean> {
    const user = await this.getCurrentUser();
    return !!user;
  }

  get authState() {
    return this.afAuth.authState;
  }
}