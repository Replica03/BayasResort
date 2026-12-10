import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { IonicModule, AlertController, LoadingController } from '@ionic/angular';
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import { firebaseConfig } from '../../environments/environment';

@Component({
  selector: 'app-log-in',
  templateUrl: './log-in.page.html',
  styleUrls: ['./log-in.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
    RouterModule
  ]
})
export class LogInPage implements OnInit {
  loginForm: FormGroup;
  showPassword = false;

  constructor(
    private formBuilder: FormBuilder,
    private router: Router,
    private alertController: AlertController,
    private loadingController: LoadingController
  ) {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    this.loginForm = this.formBuilder.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });
  }

  ngOnInit() {}

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  async login() {
    if (this.loginForm.valid) {
      this.loginForm.disable();
      const loading = await this.loadingController.create({
        message: 'Signing in...',
        spinner: 'circles'
      });
      await loading.present();

      try {
        const { email, password } = this.loginForm.value;
        await firebase.auth().signInWithEmailAndPassword(email, password);
        await loading.dismiss();
        this.router.navigate(['/home']);
      } catch (error) {
        await loading.dismiss();
        this.loginForm.enable();
        await this.handleAuthError(error);
      }
    } else {
      this.markFormFieldsAsTouched();
    }
  }

  private markFormFieldsAsTouched() {
    Object.values(this.loginForm.controls).forEach(control => {
      control.markAsTouched();
    });
  }

  async forgotPassword() {
    const alert = await this.alertController.create({
      cssClass: 'reset-password-alert',
      header: 'Reset Password',
      message: 'Enter your email address and we\'ll send you a link to reset your password.',
      inputs: [
        {
          name: 'email',
          type: 'email',
          placeholder: 'Enter your email',
          value: this.loginForm.get('email')?.value || '',
          attributes: {
            autocapitalize: 'off',
            autocomplete: 'email',
            spellcheck: 'false',
          }
        }
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel',
          cssClass: 'alert-button-cancel'
        },
        {
          text: 'Reset',
          cssClass: 'alert-button-reset',
          handler: async (data) => {
            if (!data.email) {
              this.showError('Please enter your email address.');
              return false;
            }
            try {
              await firebase.auth().sendPasswordResetEmail(data.email);
              this.showSuccess('Password reset email has been sent.');
              return true;
            } catch (error) {
              this.showError('Failed to send reset email. Please try again.');
              return false;
            }
          }
        }
      ],
      backdropDismiss: false
    });
    await alert.present();
  }

  private async handleAuthError(error: any) {
    let message = 'An error occurred during login.';
    switch (error.code) {
      case 'auth/invalid-email':
        message = 'Invalid email address format.';
        break;
      case 'auth/user-disabled':
        message = 'This account has been disabled. Please contact support.';
        break;
      case 'auth/user-not-found':
      case 'auth/wrong-password':
        message = 'Invalid email or password.';
        break;
      case 'auth/too-many-requests':
        message = 'Too many failed attempts. Please try again later.';
        break;
    }
    await this.showError(message);
  }

  private async showError(message: string) {
    const alert = await this.alertController.create({
      header: 'Error',
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  private async showSuccess(message: string) {
    const alert = await this.alertController.create({
      header: 'Success',
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  goBack() {
    this.router.navigate(['/']);
  }
}
