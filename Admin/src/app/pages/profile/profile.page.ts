import { Component, OnInit, OnDestroy } from '@angular/core';
import { IonicModule, ToastController } from '@ionic/angular';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  standalone: true,
  imports: [IonicModule, ReactiveFormsModule, CommonModule]
})
export class ProfilePage implements OnInit, OnDestroy {
  profileForm: FormGroup;
  isLoading = false;
  private destroy$ = new Subject<void>();
  constructor(
    public authService: AuthService,
    private fb: FormBuilder,
    private toastController: ToastController
  ) {
    this.profileForm = this.fb.group({
      displayName: ['', [Validators.required, Validators.minLength(2)]],
      email: [{ value: '', disabled: true }],
      photoURL: ['']
    });
  }

  handleImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img) {
      img.src = 'assets/default-avatar.png';
    }
  }  ngOnInit() {
    
    const savedData = this.loadFromLocalStorage();
    
    
    this.profileForm.patchValue({
      displayName: savedData.displayName,
      email: savedData.email,
      photoURL: savedData.photoURL
    });    
    
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
  private saveToLocalStorage(data: any) {
    localStorage.setItem('profileData', JSON.stringify(data));
  }
  private loadFromLocalStorage() {
    const savedData = localStorage.getItem('profileData');
    if (savedData) {
      return JSON.parse(savedData);
    }
    return {
      displayName: 'Admin User',
      email: 'baluterainier18@gmail.com',
      photoURL: '',
      lastUpdated: new Date().toISOString()
    };
  }

  get lastUpdated(): string {
    return this.loadFromLocalStorage()?.lastUpdated || new Date().toISOString();
  }
  async updateProfile() {
    if (this.profileForm.valid) {
      try {
        this.isLoading = true;
        const formData = {
          displayName: this.profileForm.get('displayName')?.value || 'Admin User',
          email: 'baluterainier18@gmail.com',
          photoURL: this.profileForm.get('photoURL')?.value || '',
          lastUpdated: new Date().toISOString()
        };
        
        
        this.saveToLocalStorage(formData);
        
        const toast = await this.toastController.create({
          message: 'Profile updated successfully',
          duration: 2000,
          color: 'success',
          position: 'top'
        });
        await toast.present();
      } catch (error) {
        const toast = await this.toastController.create({
          message: error instanceof Error ? error.message : 'Failed to update profile',
          duration: 3000,
          color: 'danger',
          position: 'top'
        });
        await toast.present();
      } finally {
        this.isLoading = false;
      }
    }
  }

  async onPhotoSelect(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      if (!file.type.startsWith('image/')) {
        const toast = await this.toastController.create({
          message: 'Please select an image file',
          duration: 2000,
          color: 'warning'
        });
        await toast.present();
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        this.profileForm.patchValue({
          photoURL: reader.result as string
        });
      };
      reader.readAsDataURL(file);
    }
  }
}
