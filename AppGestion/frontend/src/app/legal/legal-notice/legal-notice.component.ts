import { Component, ChangeDetectionStrategy } from '@angular/core';
import { LegalFooterComponent } from '../legal-footer/legal-footer.component';

@Component({
  selector: 'app-legal-notice',
  standalone: true,
  imports: [LegalFooterComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './legal-notice.component.html',
})
export class LegalNoticeComponent {}
