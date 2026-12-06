import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-about-hero-preview',
  imports: [TranslateModule],
  templateUrl: './about-hero-preview.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './about-hero-preview.component.scss',
})
export class AboutHeroPreviewComponent {}
