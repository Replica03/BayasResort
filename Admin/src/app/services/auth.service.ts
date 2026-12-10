import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Router } from '@angular/router';

export interface User {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: 'admin' | 'user';
  lastLogin?: Date;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private state = new BehaviorSubject<AuthState>({
    user: this.getCurrentUserFromStorage() || null,
    loading: false,
    error: null
  });
  currentUser$ = this.state.asObservable();
  loading$ = new BehaviorSubject<boolean>(false);

  constructor(private router: Router) {
    this.initializeAuth();
  }

  private getCurrentUserFromStorage(): any {
    const userData = localStorage.getItem('user');
    const profileData = localStorage.getItem('profileData');
    let user = userData ? JSON.parse(userData) : null;
    const profile = profileData ? JSON.parse(profileData) : null;
    
    if (user && profile) {
      user = { ...user, ...profile };
    }
    return user;
  }

  private async initializeAuth() {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      try {
        const user = JSON.parse(savedUser);
        this.updateState({ user, loading: false, error: null });
      } catch (error) {
        this.handleError('Failed to restore session');
      }
    }
  }

  get currentUser(): User | null {
    return this.state.value.user;
  }

  private updateState(state: Partial<AuthState>) {
    this.state.next({ ...this.state.value, ...state });
  }

  private handleError(message: string): never {
    this.updateState({ error: message, loading: false });
    throw new Error(message);
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    this.loading$.next(true);
    try {
      if (!this.currentUser) {
        throw new Error('No authenticated user');
      }

      const storedPassword = localStorage.getItem('userPassword');
      if (storedPassword !== currentPassword) {
        throw new Error('Current password is incorrect');
      }

      await new Promise(resolve => setTimeout(resolve, 500));
      
      localStorage.setItem('userPassword', newPassword);
    } catch (error) {
      this.handleError(error instanceof Error ? error.message : 'Failed to change password');
    } finally {
      this.loading$.next(false);
    }
  }

  async updateProfile(updates: Partial<User>): Promise<void> {
    this.loading$.next(true);
    try {
      const currentUser = this.getCurrentUserFromStorage();
      if (!currentUser) {
        throw new Error('No authenticated user');
      }

      const updatedUser = {
        ...currentUser,
        ...updates,
        lastUpdated: new Date().toISOString()
      };

      localStorage.setItem('user', JSON.stringify(updatedUser));
      localStorage.setItem('profileData', JSON.stringify(updatedUser));
      
      this.state.next({
        user: updatedUser,
        loading: false,
        error: null
      });
    } catch (error) {
      this.handleError('Failed to update profile');
    } finally {
      this.loading$.next(false);
    }
  }

  async logout(): Promise<void> {
    this.loading$.next(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      
      localStorage.removeItem('user');
      localStorage.removeItem('userPassword');
      this.updateState({ user: null, error: null });
      await this.router.navigate(['/login']);
    } catch (error) {
      this.handleError('Failed to logout');
    } finally {
      this.loading$.next(false);
    }
  }
}
