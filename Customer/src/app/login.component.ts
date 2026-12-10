import { Component } from '@angular/core';
import { AuthService } from './auth.service';
import { Router } from '@angular/router';
import { LoadingController, IonicModule } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-login',
  template: `
    <ion-content>
      <form (ngSubmit)="login()">
        <ion-item>
          <ion-label position="floating">Email</ion-label>
          <ion-input [(ngModel)]="email" name="email" type="email" required></ion-input>
        </ion-item>
        <ion-item>
          <ion-label position="floating">Password</ion-label>
          <ion-input [(ngModel)]="password" name="password" type="password" required></ion-input>
        </ion-item>
        <ion-button expand="block" type="submit" class="ion-margin-top">
          Sign In
        </ion-button>
      </form>
      <ion-text color="danger" *ngIf="errorMessage">
        <p class="ion-text-center">{{ errorMessage }}</p>
      </ion-text>
      <ion-button expand="block" fill="clear" (click)="loginAsGuest()" class="ion-margin-top">
        Continue as Guest
      </ion-button>
    </ion-content>
  `,
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule]
})
export class LoginComponent {
  email = '';
  password = '';
  errorMessage = '';

  constructor(
    private authService: AuthService,
    private router: Router,
    private loadingController: LoadingController
  ) {}

  async login() {
    if (!this.email || !this.password) {
      this.errorMessage = 'Please enter email and password';
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Signing in...',
      spinner: 'circles',
      translucent: true,
      backdropDismiss: false
    });

    try {
      await loading.present();
      await this.authService.signIn(this.email, this.password);
      await new Promise(resolve => setTimeout(resolve, 1500));
      await this.router.navigate(['/tabs/explore'], { replaceUrl: true });
    } catch (error: any) {
      console.error('Login error:', error);
      if (error.code === 'auth/invalid-credential') {
        this.errorMessage = 'Invalid email or password. Please try again.';
      } else {
        this.errorMessage = error.message || 'Login failed';
      }
    } finally {
      if (loading) {
        await loading.dismiss();
      }
    }
  }

  async loginAsGuest() {
    const loading = await this.loadingController.create({
      message: 'Continuing as Guest...',
      spinner: 'circles',
      translucent: true,
      backdropDismiss: false
    });

    try {
      await loading.present();
      await new Promise(resolve => setTimeout(resolve, 1500));
      await this.router.navigate(['/tabs/explore'], { replaceUrl: true });
    } catch (error) {
      console.error('Guest login navigation error:', error);
      this.errorMessage = 'Failed to continue as guest. Please try again.';
    } finally {
      if (loading) {
        await loading.dismiss();
      }
    }
  }
}