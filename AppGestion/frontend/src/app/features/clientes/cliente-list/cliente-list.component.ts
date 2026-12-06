import { ChangeDetectorRef, Component, DestroyRef, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../../core/auth/auth.service';
import { ClienteService } from '../../../core/services/cliente.service';
import { Cliente } from '../../../core/models/cliente.model';
import { ConfirmDialogComponent } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { HintBannerComponent } from '../../../shared/hint-banner/hint-banner.component';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

@Component({
    selector: 'app-cliente-list',
    imports: [
        RouterLink,
        MatTableModule,
        MatButtonModule,
        MatIconModule,
        MatSnackBarModule,
        MatTooltipModule,
        TranslateModule,
        HintBannerComponent,
    ],
    template: `
    <div class="cliente-list">
      @if (provisionalesCount > 0) {
        <div class="banner-fiscal" role="status">
          {{ 'cliList.provisionalBanner' | translate: { count: provisionalesCount } }}
        </div>
      }

      <app-hint-banner
        storageKey="hint_clientes_v1"
        title="¿Cómo usar los clientes?"
        [steps]="[
          { icon: 'person_add', text: 'Añade tus clientes aquí con su nombre, email y teléfono.' },
          { icon: 'description', text: 'Al crear un presupuesto, selecciona el cliente directamente — no hace falta escribir sus datos cada vez.' },
          { icon: 'insights', text: 'Desde «Ver estado» accedes a todos sus presupuestos, facturas y cobros pendientes.' }
        ]"
      />

      <div class="header">
        <h1>{{ 'cliList.title' | translate }}</h1>
        @if (auth.canMutate()) {
        <a mat-raised-button color="primary" routerLink="/clientes/nuevo">
          <mat-icon>add</mat-icon>
          {{ 'cliList.newClient' | translate }}
        </a>
        }
      </div>
      <div class="table-container">
        <table mat-table [dataSource]="dataSource" class="full-width">
          <ng-container matColumnDef="nombre">
            <th mat-header-cell *matHeaderCellDef>{{ 'cliList.colName' | translate }}</th>
            <td mat-cell *matCellDef="let row">{{ row.nombre }}</td>
          </ng-container>
          <ng-container matColumnDef="estadoPanel">
            <th mat-header-cell *matHeaderCellDef>{{ 'cliList.colPaymentsDocs' | translate }}</th>
            <td mat-cell *matCellDef="let row">
              <a
                mat-stroked-button
                color="primary"
                [routerLink]="['/clientes', row.id, 'panel']"
                class="btn-ver-estado"
              >
                <mat-icon>insights</mat-icon>
                {{ 'cliList.viewStatus' | translate }}
              </a>
            </td>
          </ng-container>
          <ng-container matColumnDef="email">
            <th mat-header-cell *matHeaderCellDef>{{ 'cliList.colEmail' | translate }}</th>
            <td mat-cell *matCellDef="let row">{{ row.email }}</td>
          </ng-container>
          <ng-container matColumnDef="telefono">
            <th mat-header-cell *matHeaderCellDef>{{ 'cliList.colPhone' | translate }}</th>
            <td mat-cell *matCellDef="let row">{{ row.telefono }}</td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef></th>
            <td mat-cell *matCellDef="let row">
              @if (auth.canMutate()) {
              <button mat-icon-button [routerLink]="['/clientes', row.id]" [matTooltip]="'cliList.tooltipEdit' | translate">
                <mat-icon>edit</mat-icon>
              </button>
              <button mat-icon-button color="warn" (click)="delete(row)" [matTooltip]="'cliList.tooltipDelete' | translate">
                <mat-icon>delete</mat-icon>
              </button>
              }
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
          <tr class="mat-row empty-row" *matNoDataRow>
            <td class="mat-cell" colspan="5">
              <div class="empty-state">
                <mat-icon class="empty-illus" aria-hidden="true">groups</mat-icon>
                @if (cargando) {
                  <p class="empty-title">{{ 'common.loading' | translate }}</p>
                } @else {
                  <p class="empty-title">{{ 'cliList.emptyTitle' | translate }}</p>
                  <p class="empty-text">{{ 'cliList.emptyText' | translate }}</p>
                  @if (auth.canMutate()) {
                  <a mat-stroked-button color="primary" routerLink="/clientes/nuevo">{{ 'cliList.newClient' | translate }}</a>
                  }
                }
              </div>
            </td>
          </tr>
        </table>
      </div>
    </div>
  `,
    changeDetection: ChangeDetectionStrategy.Eager,
    styles: [`
    .banner-fiscal {
      margin-bottom: 16px;
      padding: 12px 16px;
      border-radius: 10px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      font-size: 0.9375rem;
      color: #475569;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
    }

    .table-container {
      overflow-x: auto;
    }

    .full-width {
      width: 100%;
    }

    .btn-ver-estado mat-icon {
      margin-right: 4px;
      font-size: 18px;
      width: 18px;
      height: 18px;
    }

    .empty-row .mat-mdc-cell {
      border-bottom: none;
      padding: 48px 24px;
    }

    .empty-state {
      text-align: center;
      max-width: 360px;
      margin: 0 auto;
      color: var(--app-text-secondary, #64748b);
    }

    .empty-illus {
      font-size: 64px;
      width: 64px;
      height: 64px;
      color: var(--app-accent-copper, #b87333);
      opacity: 0.85;
    }

    .empty-title {
      margin: 16px 0 8px;
      font-size: 1.125rem;
      font-weight: 600;
      color: var(--app-text-primary, #0f172a);
      font-family: 'Sora', 'IBM Plex Sans', sans-serif;
    }

    .empty-text {
      margin: 0 0 20px;
      font-size: 0.9375rem;
      line-height: 1.5;
    }
  `]
})
export class ClienteListComponent implements OnInit {
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  displayedColumns = ['nombre', 'estadoPanel', 'email', 'telefono', 'actions'];
  dataSource = new MatTableDataSource<Cliente>([]);
  provisionalesCount = 0;
  cargando = false;

  constructor(
    public auth: AuthService,
    private clienteService: ClienteService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.translate.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.cdr.markForCheck());
    this.load();
  }

  load(): void {
    this.cargando = true;
    this.clienteService.getAll().subscribe({
      next: (data) => {
        this.dataSource.data = data;
        this.provisionalesCount = data.filter((c) => c.estadoCliente === 'PROVISIONAL').length;
        this.cargando = false;
        queueMicrotask(() => this.cdr.detectChanges());
      },
      error: () => {
        this.cargando = false;
        queueMicrotask(() => this.cdr.detectChanges());
        this.snackBar.open(
          this.translate.instant('snack.clientsLoadFail'),
          this.translate.instant('common.close'),
          { duration: 5000 },
        );
      },
    });
  }

  delete(cliente: Cliente): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: this.translate.instant('cliList.dlgDeleteTitle'),
        message: this.translate.instant('cliList.dlgDeleteMsg', { name: cliente.nombre }),
      },
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.clienteService.delete(cliente.id).subscribe({
          next: () => {
            this.snackBar.open(this.translate.instant('snack.clientDeleted'), this.translate.instant('common.close'), {
              duration: 3000,
            });
            this.load();
          },
          error: () => {
            this.snackBar.open(
              this.translate.instant('snack.clientDeleteFail'),
              this.translate.instant('common.close'),
              { duration: 3000 },
            );
          },
        });
      }
    });
  }
}
