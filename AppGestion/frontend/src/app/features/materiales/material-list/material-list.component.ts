import { ChangeDetectorRef, Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../../core/auth/auth.service';
import { MaterialService } from '../../../core/services/material.service';
import { Material } from '../../../core/models/material.model';
import { ConfirmDialogComponent } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { HintBannerComponent } from '../../../shared/hint-banner/hint-banner.component';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

@Component({
    selector: 'app-material-list',
    imports: [
        CommonModule,
        RouterLink,
        MatTableModule,
        MatButtonModule,
        MatIconModule,
        MatSnackBarModule,
        MatTooltipModule,
        HintBannerComponent,
        TranslateModule,
    ],
    template: `
    <div class="material-list">
      <app-hint-banner
        storageKey="hint_materiales_v1"
        title="¿Para qué sirven los materiales?"
        [steps]="[
          { icon: 'add_circle', text: 'Crea aquí tus materiales con nombre, precio y unidad de medida.' },
          { icon: 'description', text: 'Al crear un presupuesto, selecciónalos desde el desplegable — el precio se rellena solo.' },
          { icon: 'bolt', text: 'Los más usados aparecen como accesos rápidos para añadirlos con un solo clic.' }
        ]"
      />
      <div class="header">
        <h1>Materiales</h1>
        @if (auth.canMutate()) {
        <a mat-raised-button color="primary" routerLink="/materiales/nuevo">
          <mat-icon>add</mat-icon>
          Nuevo material
        </a>
        }
      </div>
      <div class="table-container">
        <table mat-table [dataSource]="dataSource" class="full-width">
          <ng-container matColumnDef="nombre">
            <th mat-header-cell *matHeaderCellDef>Nombre</th>
            <td mat-cell *matCellDef="let row">{{ row.nombre }}</td>
          </ng-container>
          <ng-container matColumnDef="precioUnitario">
            <th mat-header-cell *matHeaderCellDef>Precio unitario</th>
            <td mat-cell *matCellDef="let row">{{ row.precioUnitario | number:'1.2-2' }} €</td>
          </ng-container>
          <ng-container matColumnDef="unidadMedida">
            <th mat-header-cell *matHeaderCellDef>Unidad</th>
            <td mat-cell *matCellDef="let row">{{ row.unidadMedida || 'ud' }}</td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef></th>
            <td mat-cell *matCellDef="let row">
              @if (auth.canMutate()) {
              <button mat-icon-button [routerLink]="['/materiales', row.id]" matTooltip="Editar">
                <mat-icon>edit</mat-icon>
              </button>
              <button mat-icon-button color="warn" (click)="delete(row)" matTooltip="Eliminar">
                <mat-icon>delete</mat-icon>
              </button>
              }
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
          <tr class="mat-row" *matNoDataRow>
            <td class="mat-cell" colspan="4">{{ cargando ? ('common.loading' | translate) : 'No hay materiales. Crea uno para empezar.' }}</td>
          </tr>
        </table>
      </div>
    </div>
  `,
    changeDetection: ChangeDetectionStrategy.Eager,
    styles: [`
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
  `]
})
export class MaterialListComponent implements OnInit {
  displayedColumns = ['nombre', 'precioUnitario', 'unidadMedida', 'actions'];
  dataSource = new MatTableDataSource<Material>([]);
  cargando = false;
  private readonly cdr = inject(ChangeDetectorRef);

  constructor(
    public auth: AuthService,
    private materialService: MaterialService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private translate: TranslateService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.cargando = true;
    this.materialService.getAll().subscribe({
      next: (data) => {
        this.dataSource.data = data;
        this.cargando = false;
        queueMicrotask(() => this.cdr.detectChanges());
      },
      error: () => {
        this.cargando = false;
        queueMicrotask(() => this.cdr.detectChanges());
        this.snackBar.open(this.translate.instant('snack.materialsLoadFail'), this.translate.instant('common.close'), {
          duration: 5000,
        });
      },
    });
  }

  delete(material: Material): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Eliminar material',
        message: `¿Eliminar "${material.nombre}"?`,
      },
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.materialService.delete(material.id).subscribe({
          next: () => {
            this.snackBar.open(this.translate.instant('snack.materialDeleted'), this.translate.instant('common.close'), {
              duration: 3000,
            });
            this.load();
          },
          error: () => {
            this.snackBar.open(this.translate.instant('snack.materialDeleteFail'), this.translate.instant('common.close'), {
              duration: 3000,
            });
          },
        });
      }
    });
  }
}
