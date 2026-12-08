import { Component, ChangeDetectionStrategy } from '@angular/core';
import { LegalFooterComponent } from '../legal-footer/legal-footer.component';

@Component({
  selector: 'app-privacy',
  standalone: true,
  imports: [LegalFooterComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './privacy.component.html',
})
export class PrivacyComponent {}
