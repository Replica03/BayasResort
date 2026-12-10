import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';
import { IonicModule, ModalController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ForgotPasswordComponent } from '../forgot-password.component';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule]
})
export class HomePage {
  // UI states
  isSignup: boolean = false;
  showForgotPassword: boolean = false;
  showVerificationInput: boolean = false;

  // Form inputs
  loginEmail: string = '';
  loginPassword: string = '';
  signupName: string = '';
  signupEmail: string = '';
  signupPassword: string = '';
  forgotPasswordEmail: string = '';

  // Messages
  verificationMessage: string = '';
  forgotPasswordMessage: string = '';

  constructor(
    private router: Router,
    private authService: AuthService,
    private modalCtrl: ModalController
  ) {
    const navigation = this.router.getCurrentNavigation();
    if (navigation?.extras?.state?.['showSignUp']) {
      this.isSignup = true;
    }
  }

  toggleForm() {
    this.isSignup = !this.isSignup;
  }

  async login() {
    if (!this.loginEmail || !this.loginPassword) {
      this.verificationMessage = 'Please enter email and password';
      return;
    }
    try {
      const userCredential = await this.authService.signIn(this.loginEmail, this.loginPassword);
      await this.authService.reloadUser();
      const user = await this.authService.getCurrentUser();
      if (!user || !user.emailVerified) {
        this.verificationMessage = 'Please verify your email before logging in.';
        return;
      }
      await this.router.navigate(['/tabs/explore'], { replaceUrl: true });
    } catch (error: any) {
      this.verificationMessage = error.message || 'Login failed.';
    }
  }

  async signup() {
    if (!this.signupName || !this.signupEmail || !this.signupPassword) {
      this.verificationMessage = 'Please fill all fields';
      return;
    }
    try {
      const userCredential = await this.authService.signUp(this.signupEmail, this.signupPassword, this.signupName);
      this.verificationMessage = 'Account created! Please check your email for a verification link.';
      this.showVerificationInput = true;
    } catch (error: any) {
      this.verificationMessage = error.message || 'Signup failed.';
    }
  }

  async verifyEmail() {
    try {
      await this.authService.reloadUser();
      const isVerified = await this.authService.isEmailVerified();
      if (isVerified) {
        this.verificationMessage = 'Email verified! You can now log in.';
        this.isSignup = false;
        this.loginEmail = this.signupEmail;
        this.showVerificationInput = false;
      } else {
        this.verificationMessage = 'Email not verified yet. Please check your inbox.';
      }
    } catch (error: any) {
      this.verificationMessage = error.message || 'Verification check failed.';
    }
  }

  async openForgotPassword() {
    const modal = await this.modalCtrl.create({
      component: ForgotPasswordComponent,
      cssClass: 'forgot-password-modal'
    });
    await modal.present();
  }

  async continueAsGuest() {
    try {
      await this.router.navigate(['/tabs/explore'], { replaceUrl: true });
    } catch (error: any) {
      console.error('Navigation error:', error);
    }
  }
}