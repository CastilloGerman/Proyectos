import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { take } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { PresupuestoIaBorradorResponse } from '../../core/models/presupuesto-ia.model';
import { PresupuestoIaService } from '../../core/services/presupuesto-ia.service';
import { PresupuestoIaRequestError } from '../../core/models/presupuesto-ia.model';

@Component({
  selector: 'app-presupuesto-ia-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslateModule,
  ],
  template: `
    <section class="ia-section" aria-labelledby="ia-panel-title">
      <h2 id="ia-panel-title">{{ 'budQuick.aiPanel.title' | translate }}</h2>
      @if (warningMessage) {
        <p class="overwrite-warning" role="alert" aria-live="assertive">{{ warningMessage }}</p>
      }
      <mat-form-field appearance="outline" class="full">
        <mat-label>{{ 'budQuick.aiPanel.descriptionLabel' | translate }}</mat-label>
        <textarea #descriptionInput matInput [(ngModel)]="texto" [ngModelOptions]="{standalone: true}"
          maxlength="8000" rows="4" aria-describedby="ia-char-count ia-status"></textarea>
      </mat-form-field>
      <div class="ai-actions">
        <span id="ia-char-count" class="char-count">
          {{ 'budQuick.aiPanel.charCount' | translate:{count: texto.length} }}
        </span>
        <button type="button" mat-raised-button color="primary" class="ai-generate"
          (click)="generar()" [disabled]="loading || desactivada || !texto.trim() || texto.length > 8000 || !canGenerate"
          [attr.aria-disabled]="loading || desactivada || !texto.trim() || texto.length > 8000 || !canGenerate">
          <mat-icon>{{ loading ? 'sync' : 'auto_awesome' }}</mat-icon>
          {{ (loading ? 'budQuick.aiPanel.generating' : 'budQuick.aiPanel.generate') | translate }}
        </button>
      </div>
      <p #statusElement id="ia-status" class="ai-status" [class.error-message]="!!errorMessage"
        [hidden]="!statusMessage" [attr.role]="errorMessage ? 'alert' : 'status'"
        aria-live="polite" aria-atomic="true" tabindex="-1">{{ statusMessage }}</p>
    </section>
  `,
  styles: [`
    .ia-section { margin: 8px 0 18px; padding: 12px; border: 1px solid #64748b; border-radius: 12px; background: #f8fafc; }
    h2 { margin: 0 0 10px; font-size: 1rem; font-weight: 600; }
    .full { width: 100%; display: block; }
    .ai-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
    .char-count { color: var(--app-text-secondary, #64748b); font-size: .875rem; }
    .ai-generate { min-height: 48px; }
    .ai-status { margin: 10px 0 0; padding: 8px 10px; border-radius: 8px; background: rgba(30, 58, 138, .06); }
    .error-message { color: #b91c1c; font-weight: 600; background: rgba(185, 28, 28, .07); }
    .overwrite-warning { margin: 0 0 12px; padding: 10px 12px; border: 1px solid #b45309; border-radius: 8px; color: #92400e; background: #fffbeb; }
    @media (max-width: 480px) { .ai-actions { align-items: stretch; } .ai-generate { width: 100%; } }
  `],
})
export class PresupuestoIaPanelComponent implements AfterViewInit {
  @Input() canGenerate = true;
  @Input() clientId: number | null = null;
  @Input() hasExistingItems = false;
  @Input() warningMessage = '';
  @Input() focusOnInit = false;
  @Output() borradorGenerado = new EventEmitter<PresupuestoIaBorradorResponse>();
  @ViewChild('descriptionInput') private descriptionInput?: ElementRef<HTMLTextAreaElement>;
  @ViewChild('statusElement') private statusElement?: ElementRef<HTMLElement>;

  texto = '';
  loading = false;
  desactivada = false;
  statusMessage = '';
  errorMessage = '';

  constructor(
    private readonly presupuestoIaService: PresupuestoIaService,
    private readonly translate: TranslateService,
    private readonly auth: AuthService,
  ) {}

  ngAfterViewInit(): void {
    if (this.focusOnInit) setTimeout(() => this.descriptionInput?.nativeElement.focus(), 0);
  }

  generar(): void {
    const texto = this.texto.trim();
    if (!texto || texto.length > 8000 || this.loading || this.desactivada || !this.canGenerate || !this.auth.canMutate()) return;
    if (this.hasExistingItems && !window.confirm(this.translate.instant('budQuick.ai.confirmOverwrite'))) return;

    this.loading = true;
    this.errorMessage = '';
    this.statusMessage = this.translate.instant('budQuick.aiPanel.progress');
    this.presupuestoIaService.generarBorrador({
      texto,
      ...(this.clientId == null ? {} : { clienteId: this.clientId }),
    }).pipe(take(1)).subscribe({
      next: (draft) => {
        this.borradorGenerado.emit(draft);
        this.statusMessage = this.translate.instant('budQuick.aiPanel.draftReady');
        this.enfocarEstado();
      },
      error: (error: unknown) => {
        this.loading = false;
        this.errorMessage = this.mensajeError(error);
        this.statusMessage = this.errorMessage;
        this.enfocarEstado();
      },
      complete: () => this.loading = false,
    });
  }

  private mensajeError(error: unknown): string {
    const kind = error instanceof PresupuestoIaRequestError ? error.kind : 'unknown';
    if (kind === 'disabled') this.desactivada = true;
    const keys: Record<string, string> = {
      disabled: 'disabled',
      'quota-hourly': 'quotaHourly',
      'quota-daily': 'quotaDaily',
      'quota-attempts': 'quotaAttempts',
      'quota-provider': 'quotaProvider',
      provider: 'providerError',
      'too-long': 'tooLong',
      forbidden: 'forbidden',
      unauthorized: 'unauthorized',
      'invalid-request': 'invalidRequest',
      unknown: 'genericError',
    };
    return this.translate.instant(`budQuick.aiPanel.${keys[kind] ?? 'genericError'}`);
  }

  private enfocarEstado(): void {
    setTimeout(() => this.statusElement?.nativeElement.focus(), 0);
  }
}
