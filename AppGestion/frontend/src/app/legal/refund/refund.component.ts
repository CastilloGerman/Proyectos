import { Component, ChangeDetectionStrategy } from '@angular/core';
import { LegalFooterComponent } from '../legal-footer/legal-footer.component';

@Component({
  selector: 'app-refund',
  standalone: true,
  imports: [LegalFooterComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './refund.component.html',
})
export class RefundComponent {}
