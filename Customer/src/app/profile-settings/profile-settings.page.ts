import { Component, OnInit, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ToastController, ActionSheetController } from '@ionic/angular';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../auth.service';

interface UserProfile {
  displayName: string;
  email: string;
  emailVerified: boolean;
  phoneNumber?: string;
  address?: string;
  photoURL?: string; 
}

@Component({
  selector: 'app-profile-settings',
  templateUrl: './profile-settings.page.html',
  styleUrls: ['./profile-settings.page.scss'],
  standalone: true,
  imports: [
    IonicModule,
    CommonModule,
    FormsModule,
    RouterModule
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class ProfileSettingsPage implements OnInit {
  user: UserProfile = { 
    displayName: '',
    email: '',
    emailVerified: false,
    phoneNumber: '',
    address: '',
  };
  avatarUrl: string = 'assets/images/default-profile.jpg'; 
  isEditing: boolean = false;
  saveSuccess: boolean = false;
  saveError: string | null = null;
  selectedFile: File | null = null;
  constructor(
    private authService: AuthService,
    private router: Router,
    private toastCtrl: ToastController,
    private actionSheetCtrl: ActionSheetController
  ) {}

  ngOnInit() {
    this.loadUserProfile();
  }
  async loadUserProfile() {
    try {
      const firebaseUser = await this.authService.getCurrentUser();
      if (firebaseUser) {
        this.user.displayName = firebaseUser.displayName || '';
        this.user.email = firebaseUser.email || '';
        this.user.emailVerified = firebaseUser.emailVerified || false;
      
        const userData = await this.authService.getUserData();
        if (userData) {
          this.user.phoneNumber = userData.phoneNumber || '';
          this.user.address = userData.address || '';
          if (userData['profileImageData']) {
            this.avatarUrl = userData['profileImageData'];
          } else {
            this.avatarUrl = 'assets/images/default-profile.jpg';
          }
        } else {
          this.avatarUrl = 'assets/images/default-profile.jpg';
        }
      } else {
        this.router.navigate(['/']);
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
    }
  }

  toggleEditMode() {
    this.isEditing = !this.isEditing;
    if (!this.isEditing) {
      this.loadUserProfile(); 
    }
  }

  async saveProfile() {
    try {
      const firebaseUser = await this.authService.getCurrentUser();
      if (!firebaseUser) {
        await this.showToast('You must be logged in to save your profile.', 'danger');
        return;
      }

      if (firebaseUser.displayName !== this.user.displayName) {
        await firebaseUser.updateProfile({ displayName: this.user.displayName });
      }

      const userDataToUpdate: Partial<UserProfile> = {
        displayName: this.user.displayName, 
        phoneNumber: this.user.phoneNumber,
        address: this.user.address,
      };
      await this.authService.updateUserData(userDataToUpdate);

      this.saveSuccess = true;
      this.saveError = null;
      this.isEditing = false;

      setTimeout(() => {
        this.saveSuccess = false;
      }, 3000);

      await this.showToast('Profile updated successfully', 'success');
    } catch (error: any) {
      this.saveError = error.message || 'Failed to update profile';
      this.saveSuccess = false;

      setTimeout(() => {
        this.saveError = null;
      }, 5000);

      await this.showToast('Failed to update profile', 'danger');
    }
  }

  triggerFileInput(): void {
    const fileInputElement = document.getElementById('profilePictureInput') as HTMLInputElement;
    if (fileInputElement) {
      fileInputElement.click();
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length) {
      const file = input.files[0];
      if (file.type.startsWith('image/')) {
        this.uploadProfilePicture(file);
      } else {
        this.showToast('Please select a valid image file.', 'danger');
      }
      input.value = ''; 
    }
  }
  async uploadProfilePicture(file: File): Promise<void> {
    try {
      const loadingToast = await this.toastCtrl.create({
        message: 'Processing image...',
        duration: 0, 
        position: 'bottom'
      });
      await loadingToast.present();

      const firebaseUser = await this.authService.getCurrentUser();
      if (!firebaseUser || !firebaseUser.uid) {
        await loadingToast.dismiss();
        await this.showToast('User not found. Cannot update profile picture.', 'danger');
        return;
      }
      const reader = new FileReader();
      const base64Image = await new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result);
        };
        reader.onerror = () => {
          reject(new Error('Failed to read file'));
        };
        reader.readAsDataURL(file);
      });
      const compressedImage = await this.compressImage(base64Image);
      const timestamp = new Date().getTime();
      const profilePicId = `profile_${timestamp}`;
      
      const updateData: { [key: string]: any } = {
        ['profileImageData']: compressedImage,  
        ['profileImageTimestamp']: timestamp   
      };
      await this.authService.updateUserData(updateData);
      
      this.avatarUrl = compressedImage;
      
      await loadingToast.dismiss();
      await this.showToast('Profile picture updated successfully!', 'success');
    } catch (error) {
      console.error('Error updating profile picture:', error);
      await this.showToast('Failed to update profile picture. Please try again.', 'danger');
    }
  }

  private async compressImage(base64Image: string): Promise<string> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {       
        const MAX_WIDTH = 250;
        const MAX_HEIGHT = 250;
        
        let width = img.width;
        let height = img.height;
        
        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }
        
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        const compressedImage = canvas.toDataURL('image/jpeg', 0.6);
        resolve(compressedImage);
      };
      img.src = base64Image;
    });
  }

  async showToast(message: string, color: string = 'primary') {
    const toast = await this.toastCtrl.create({
      message: message,
      duration: 3000,
      color: color,
      position: 'bottom'
    });
    toast.present();
  }

  async presentActionSheet() {
    const actionSheet = await this.actionSheetCtrl.create({
      header: 'Select Image Source',
      buttons: [
        {
          text: 'Load from Library',
          handler: () => {
            this.triggerFileInput();
          }
        },

        {
          text: 'Cancel',
          role: 'cancel'
        }
      ]
    });
    await actionSheet.present();
  }

}