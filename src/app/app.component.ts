import { Component, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ThemeService } from './shared/services/theme.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterModule,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent {
  title = 'Portfolio';

  constructor() {
    // Áp giao diện sáng/tối đã lưu cho mọi trang, kể cả trang 404 (không có nút đổi giao diện)
    inject(ThemeService);
  }
}
