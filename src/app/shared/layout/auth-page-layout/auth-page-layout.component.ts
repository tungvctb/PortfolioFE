import { Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { GridShapeComponent } from '../../components/common/grid-shape/grid-shape.component';
import { LanguageToggleComponent } from '../../components/common/language-toggle/language-toggle.component';
import { ThemeToggleTwoComponent } from '../../components/common/theme-toggle-two/theme-toggle-two.component';

@Component({
  selector: 'app-auth-page-layout',
  imports: [
    GridShapeComponent,
    LanguageToggleComponent,
    ThemeToggleTwoComponent,
    TranslatePipe,
  ],
  templateUrl: './auth-page-layout.component.html',
  styles: ``
})
export class AuthPageLayoutComponent {

}
