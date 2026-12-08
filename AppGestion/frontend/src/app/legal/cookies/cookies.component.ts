import { Component, ChangeDetectionStrategy } from '@angular/core';
import { LegalFooterComponent } from '../legal-footer/legal-footer.component';

@Component({
  selector: 'app-cookies',
  standalone: true,
  imports: [LegalFooterComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './cookies.component.html',
})
export class CookiesComponent {}
