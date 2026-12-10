import { Component, OnInit } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { HeaderComponent } from '../header.component';

interface GalleryItem {
  imagePath: string;
  imageUrl?: string;
  title: string;
  description: string;
  category: string;
  images: string[];
}

@Component({
  selector: 'app-gallery',
  templateUrl: './gallery.page.html',
  styleUrls: ['./gallery.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule, RouterModule, HeaderComponent] 
})
export class GalleryPage implements OnInit {
  selectedCategory: string = 'all';
  filteredItems: GalleryItem[] = [];
  overlayVisible: boolean = false;
  overlayItem: GalleryItem | null = null;
  overlayImageIndex: number = 0;

  allItems: GalleryItem[] = [
    {
      imagePath: 'assets/images/room1.jpg',
      title: 'Regular Room',
      description: 'Spacious room with garden view',
      category: 'rooms',
      images: ['assets/images/room1.jpg']
    },
    {
      imagePath: 'assets/images/room2.jpg',
      title: 'Suite Room',
      description: 'Luxury suite with separate living area',
      category: 'rooms',
      images: ['assets/images/room2.jpg']
    },
    {
      imagePath: 'assets/images/room3.jpg',
      title: 'Family Room',
      description: 'Perfect for family stays with extra space',
      category: 'rooms',
      images: ['assets/images/room3.jpg']
    },
    {
      imagePath: 'assets/images/pool.jpg',
      title: 'Swimming Pool',
      description: 'Refreshing pool with sun loungers',
      category: 'pools',
      images: ['assets/images/pool.jpg']
    },
    {
      imagePath: 'assets/images/pool2.jpg',
      title: 'Kiddie Pool',
      description: 'Safe and fun pool for children',
      category: 'pools',
      images: ['assets/images/pool2.jpg']
    },
    {
      imagePath: 'assets/images/cottage1.jpg',
      title: 'Cottage',
      description: 'Cozy cottage with pool view',
      category: 'cottages',
      images: ['assets/images/cottage1.jpg']
    },
    {
      imagePath: 'assets/images/coffee.jpg',
      title: 'Coffee Shop',
      description: 'Freshly brewed coffee and pastries',
      category: 'cafe',
      images: ['assets/images/coffee.jpg']
    }
  ];

  constructor(private router: Router) { }

  ngOnInit(): void {
    this.loadGalleryImages();
    this.filterItems();
  }

  loadGalleryImages(): void {
    this.allItems.forEach(item => {
      if (!item.images || item.images.length === 0) {
        item.images = [item.imagePath];
      }
      item.imageUrl = item.imagePath;
    });
  }

  filterItems(): void {
    this.filteredItems = this.selectedCategory === 'all' 
      ? this.allItems 
      : this.allItems.filter(item => item.category === this.selectedCategory);
  }

  openOverlay(item: GalleryItem, imageIndex: number = 0): void {
    if (!item.images || item.images.length === 0) {
      console.warn('No images available for this item');
      return;
    }
    this.overlayItem = item;
    this.overlayImageIndex = Math.min(imageIndex, item.images.length - 1);
    this.overlayVisible = true;
  }

  closeOverlay(): void {
    this.overlayVisible = false;
    this.overlayItem = null;
    this.overlayImageIndex = 0;
  }

  prevImage(): void {
    if (!this.overlayItem?.images?.length) return;
    const length = this.overlayItem.images.length;
    if (length > 1) {
      this.overlayImageIndex = (this.overlayImageIndex - 1 + length) % length;
    }
  }

  nextImage(): void {
    if (!this.overlayItem?.images?.length) return;
    const length = this.overlayItem.images.length;
    if (length > 1) {
      this.overlayImageIndex = (this.overlayImageIndex + 1) % length;
    }
  }

  hasMultipleOverlayImages(): boolean {
    return !!(this.overlayItem?.images && this.overlayItem.images.length > 1);
  }

  getCurrentOverlayImage(): string {
    if (!this.overlayItem?.images?.length) return '';
    return this.overlayItem.images[this.overlayImageIndex] || this.overlayItem.imagePath;
  }

  handleImageError(event: Event): void {
    const target = event.target as HTMLImageElement;
    if (target) {
      target.src = 'assets/images/default-image.jpg';
    }
  }

  goToHome(): void {
    this.router.navigate(['/home']);
  }

  signOut(): void {
    this.router.navigate(['/home']);
  }
}
