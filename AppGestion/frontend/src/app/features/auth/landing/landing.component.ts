import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnDestroy, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { NOEMI_FOUNDER_LINKEDIN_URL } from '../../../core/constants/noemi-site.constants';
import { LegalFooterComponent } from '../../../legal/legal-footer/legal-footer.component';
import { AnimatedBackgroundComponent } from '../../../shared/animated-background/animated-background.component';

const PAGE_TITLE = 'Noemí — Gestión para autónomos';
const PAGE_DESCRIPTION = 'Gestión de presupuestos, facturas y clientes para autónomos.';
const CANONICAL = 'https://noemiweb.com/';
const OG_IMAGE = 'https://noemiweb.com/assets/landing/og.png';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, TranslatePipe, LegalFooterComponent, AnimatedBackgroundComponent],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class LandingComponent implements AfterViewInit, OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private revealObserver?: IntersectionObserver;

  readonly founderLinkedInUrl = NOEMI_FOUNDER_LINKEDIN_URL;
  private readonly referral = signal<string | null>(null);
  readonly registerQuery = computed(() => {
    const ref = this.referral();
    return ref ? { ref } : {};
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((qp) => {
      const raw = qp.get('ref')?.trim();
      this.referral.set(raw ? raw : null);
    });
    this.writeHead();
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    if (typeof IntersectionObserver !== 'function') {
      return;
    }
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const nodes = Array.from(this.host.nativeElement.querySelectorAll('.reveal')) as HTMLElement[];
    this.revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }
          entry.target.classList.add('is-in');
          this.revealObserver?.unobserve(entry.target);
        }
      },
      { threshold: 0.2, rootMargin: '0px 0px -8% 0px' },
    );
    for (const node of nodes) {
      const top = node.getBoundingClientRect().top;
      if (top < window.innerHeight * 0.82) {
        continue;
      }
      node.classList.add('reveal-wait');
      this.revealObserver.observe(node);
    }
  }

  ngOnDestroy(): void {
    this.revealObserver?.disconnect();
    this.document.head.querySelector('link[rel="canonical"]')?.remove();
    this.document.head.querySelectorAll('[data-landing-meta]').forEach((node) => node.remove());
  }

  private writeHead(): void {
    this.title.setTitle(PAGE_TITLE);
    this.upsert('name', 'description', PAGE_DESCRIPTION);
    this.upsert('property', 'og:title', PAGE_TITLE);
    this.upsert('property', 'og:description', PAGE_DESCRIPTION);
    this.upsert('property', 'og:url', CANONICAL);
    this.upsert('property', 'og:type', 'website');
    this.upsert('property', 'og:locale', 'es_ES');
    this.upsert('property', 'og:image', OG_IMAGE);
    this.upsert('property', 'og:image:width', '1200');
    this.upsert('property', 'og:image:height', '630');
    this.upsert('property', 'og:image:alt', PAGE_TITLE);
    this.upsert('name', 'twitter:card', 'summary_large_image');
    this.upsert('name', 'twitter:title', PAGE_TITLE);
    this.upsert('name', 'twitter:description', PAGE_DESCRIPTION);
    this.upsert('name', 'twitter:image', OG_IMAGE);
    this.setCanonical(CANONICAL);
  }

  private upsert(attr: 'name' | 'property', key: string, content: string): void {
    this.meta.updateTag({ [attr]: key, content });
    this.document.head.querySelector(`meta[${attr}="${key}"]`)?.setAttribute('data-landing-meta', '1');
  }

  private setCanonical(href: string): void {
    let link = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', href);
    link.setAttribute('data-landing-meta', '1');
  }
}
