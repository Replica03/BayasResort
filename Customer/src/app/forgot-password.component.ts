import { Component, OnDestroy } from '@angular/core';
import { IonicModule, ModalController, ToastController } from '@ionic/angular';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AuthService } from './auth.service';

@Component({
  selector: 'app-forgot-password',
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="dismiss()">
            <ion-icon name="arrow-back-outline"></ion-icon>
          </ion-button>
        </ion-buttons>
        <ion-title>Reset Password</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="reset-container">
        <!-- Email Input Form -->
        <div [class.ion-hide]="emailSent">
          <ion-text color="medium">
            <p>Enter your email address and we'll send you instructions to reset your password.</p>
          </ion-text>

          <form (ngSubmit)="resetPassword()" #resetForm="ngForm">
            <ion-item>
              <ion-label position="floating">Email</ion-label>
              <ion-input
                type="email"
                [(ngModel)]="email"
                name="email"
                required
                pattern="[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}$"
              ></ion-input>
            </ion-item>

            <ion-button
              expand="block"
              type="submit"
              [disabled]="!resetForm.valid || isLoading"
              class="ion-margin-top"
            >
              <ion-spinner name="crescent" *ngIf="isLoading"></ion-spinner>
              <span *ngIf="!isLoading">Send Reset Link</span>
            </ion-button>
          </form>
        </div>

        <!-- Success Message and Resend Option -->
        <div class="instructions" *ngIf="emailSent">
          <ion-icon name="mail-outline" color="success"></ion-icon>
          <h2>Check your email</h2>
          <p>We've sent password reset instructions to:</p>
          <p class="email">{{email}}</p>
          
          <!-- Resend Button with Timer -->
          <ion-button 
            fill="clear" 
            (click)="resendResetLink()"
            [disabled]="isLoading || countdown > 0"
            class="resend-button"
          >
            <span *ngIf="countdown > 0">Resend link in {{countdown}}s</span>
            <span *ngIf="countdown === 0">Resend link</span>
          </ion-button>

          <ion-button fill="clear" (click)="dismiss()">
            Return to Login
          </ion-button>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    .reset-container {
      max-width: 400px;
      margin: 0 auto;
      padding: 20px;
    }

    .instructions {
      text-align: center;
      margin-top: 2rem;

      ion-icon {
        font-size: 48px;
        margin-bottom: 1rem;
      }

      h2 {
        margin: 1rem 0;
        color: var(--ion-color-dark);
      }

      p {
        color: var(--ion-color-medium);
        margin: 0.5rem 0;
      }

      .email {
        font-weight: bold;
        color: var(--ion-color-dark);
      }
    }

    form {
      margin-top: 1rem;
    }

    .resend-button {
      margin-top: 1rem;
      --color: var(--ion-color-medium);
    }
  `],
  standalone: true,
  imports: [IonicModule, FormsModule, CommonModule]
})
export class ForgotPasswordComponent implements OnDestroy {
  email: string = '';
  isLoading: boolean = false;
  emailSent: boolean = false;
  countdown: number = 0;
  private countdownTimer: any;

  constructor(
    private modalCtrl: ModalController,
    private authService: AuthService,
    private toastCtrl: ToastController
  ) {}

  async resetPassword() {
    if (!this.email) return;

    this.isLoading = true;
    try {
      await this.authService.resetPassword(this.email);
      this.emailSent = true;
      this.startCountdown();
      await this.showToast('Password reset email sent successfully!', 'success');
    } catch (error: any) {
      await this.showToast(
        error.message || 'Failed to send reset email. Please try again.',
        'danger'
      );
    } finally {
      this.isLoading = false;
    }
  }

  async resendResetLink() {
    if (this.countdown > 0) return;

    this.isLoading = true;
    try {
      await this.authService.resetPassword(this.email);
      this.startCountdown();
      await this.showToast('New reset link sent successfully!', 'success');
    } catch (error: any) {
      await this.showToast(
        error.message || 'Failed to send reset email. Please try again.',
        'danger'
      );
    } finally {
      this.isLoading = false;
    }
  }

  startCountdown() {
    this.countdown = 60; 
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
    }
    this.countdownTimer = setInterval(() => {
      if (this.countdown > 0) {
        this.countdown--;
      } else {
        clearInterval(this.countdownTimer);
      }
    }, 1000);
  }

  dismiss() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
    }
    this.modalCtrl.dismiss();
  }

  private async showToast(message: string, color: string) {
    const toast = await this.toastCtrl.create({
      message,
      duration: 3000,
      color,
      position: 'top'
    });
    await toast.present();
  }

  ngOnDestroy() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
    }
  }
}