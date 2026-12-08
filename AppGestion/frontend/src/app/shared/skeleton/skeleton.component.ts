import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-skeleton',
    imports: [CommonModule],
    template: `
    <div class="skeleton-wrapper" aria-busy="true">
      @for (i of rowsArray; track i) {
        <div class="skeleton-line"></div>
      }
    </div>
  `,
    changeDetection: ChangeDetectionStrategy.Eager,
    styles: [`
    .skeleton-wrapper {
      padding: 16px;
      background: var(--app-bg-card, #fff);
      border-radius: var(--app-radius-md, 12px);
      border: 1px solid var(--app-border, rgba(15, 23, 42, 0.08));
    }

    .skeleton-line {
      height: 48px;
      margin-bottom: 8px;
      border-radius: 8px;
      background: linear-gradient(
        90deg,
        color-mix(in srgb, var(--app-text-primary, #0f172a) 6%, var(--app-bg-page, #fafafa)) 0%,
        color-mix(in srgb, var(--app-text-primary, #0f172a) 12%, var(--app-bg-card, #fff)) 50%,
        color-mix(in srgb, var(--app-text-primary, #0f172a) 6%, var(--app-bg-page, #fafafa)) 100%
      );
      background-size: 200% 100%;
      animation: skeleton-shimmer 1.2s ease-in-out infinite;
    }

    .skeleton-line:last-child {
      margin-bottom: 0;
    }

    @keyframes skeleton-shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
  `]
})
export class SkeletonComponent {
  @Input() rows = 10;

  get rowsArray(): number[] {
    return Array.from({ length: this.rows }, (_, i) => i);
  }
}
