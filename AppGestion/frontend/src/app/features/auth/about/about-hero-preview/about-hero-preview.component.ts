import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-about-hero-preview',
  imports: [TranslatePipe],
  templateUrl: './about-hero-preview.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './about-hero-preview.component.scss',
})
export class AboutHeroPreviewComponent {}
