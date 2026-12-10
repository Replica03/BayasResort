import { Component, OnInit, OnDestroy } from '@angular/core';
import { IonicModule, PopoverController } from '@ionic/angular';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-profile-popover',
  templateUrl: './profile-popover.component.html',
  styleUrls: ['./profile-popover.component.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule]
})
export class ProfilePopoverComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  currentUser: any = null;
  isLoading = false;
  photoLoaded = false;

  constructor(
    private router: Router,
    public authService: AuthService,
    private popoverCtrl: PopoverController
  ) {}
  ngOnInit() {
    // Load profile data directly from localStorage
    this.loadProfileData();

    // Set up an interval to check for profile updates
    setInterval(() => this.loadProfileData(), 1000);
  }

  private loadProfileData() {
    const savedData = localStorage.getItem('profileData');
    if (savedData) {
      this.currentUser = JSON.parse(savedData);
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  handleImageLoad() {
    this.photoLoaded = true;
  }

  handleImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.includes('default-avatar.png')) {
      img.src = 'assets/default-avatar.png';
    }
  }

  async viewProfile() {
    await this.popoverCtrl.dismiss();
    await this.router.navigate(['/profile']);
  }

  async changePassword() {
    await this.popoverCtrl.dismiss();
    await this.router.navigate(['/change-password']);
  }

  async logout() {
    await this.popoverCtrl.dismiss();
    await this.authService.logout();
    await this.router.navigate(['/log-in'], { replaceUrl: true });
  }
}
