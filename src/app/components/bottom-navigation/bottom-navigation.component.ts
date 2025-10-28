import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FamilyService } from '../../services/family.service';
import { PanicService } from '../../services/panic.service';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-bottom-navigation',
  templateUrl: './bottom-navigation.component.html',
  styleUrls: ['./bottom-navigation.component.scss'],
  standalone: false
})
export class BottomNavigationComponent implements OnInit {
  userHasFamily: boolean = false;

  constructor(
    private router: Router,
    private familyService: FamilyService,
    private panicService: PanicService,
    private authService: AuthService
  ) { }

  async ngOnInit() {
    await this.checkUserFamilyStatus();
  }

  async checkUserFamilyStatus() {
    try {
      const currentUser = this.authService.getCurrentUser();
      if (currentUser) {
        this.userHasFamily = await this.familyService.checkUserHasFamily();
      }
    } catch (error) {
      console.error('Error checking family status:', error);
      this.userHasFamily = false;
    }
  }

  navigateToHome() {
    this.router.navigate(['/home']);
  }

  async navigateToFamily() {

    const hasFamily = await this.familyService.checkUserHasFamily();

    if (hasFamily) {

      this.router.navigate(['/created-family']);
    } else {

      this.router.navigate(['/register-create-family']);
    }
  }

  navigateToMenu() {
    this.router.navigate(['/notification-log']);
  }

  navigateToSettings() {
    this.router.navigate(['/settings']);
  }

  async triggerPanic() {
    console.log('🚨 Panic button clicked!');
    try {
      await this.panicService.triggerPanicAlert();
      console.log('✅ Panic alert triggered successfully');
    } catch (error) {
      console.error('❌ Error triggering panic alert:', error);
    }
  }

  isCurrentRoute(route: string): boolean {
    return this.router.url === route;
  }
}
