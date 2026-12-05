export interface FacturaItem {
  id?: number;
  materialId?: number;
  descripcion?: string;
  esTareaManual?: boolean;
  cantidad: number;
  precioUnitario: number;
  subtotal?: number;
  aplicaIva?: boolean;
  /** 21, 10, 4 o 0. El 0 mezcla exento y gravado al 0 %. */
  tipoIva?: number;
}

export interface FacturaItemRequest {
  id?: number;
  materialId?: number;
  tareaManual?: string;
  cantidad: number;
  precioUnitario: number;
  aplicaIva?: boolean;
  tipoIva?: number;
}

export interface FacturaCobro {
  id: number;
  importe: number;
  fecha: string;
  metodo?: string;
  notas?: string;
  createdAt: string;
}

export interface FacturaCobroRequest {
  importe: number;
  fecha?: string;
  metodo?: string;
  notas?: string;
}

export interface Factura {
  id: number;
  numeroFactura: string;
  clienteId: number;
  clienteNombre: string;
  clienteEmail?: string;
  presupuestoId?: number;
  fechaCreacion: string;
  fechaExpedicion?: string;
  fechaOperacion?: string;
  fechaVencimiento?: string;
  subtotal: number;
  iva: number;
  total: number;
  ivaHabilitado: boolean;
  regimenFiscal?: string;
  condicionesPago?: string;
  metodoPago: string;
  estadoPago: string;
  montoCobrado?: number;
  notas?: string;
  items: FacturaItem[];
  /** URL de pago (Stripe Checkout) si se generó. Null si la función está desactivada en el servidor. */
  paymentLinkUrl?: string | null;
  /** Función de enlace de pago activa en el servidor (app.facturas.payment-link-enabled). */
  paymentLinkEnabled?: boolean;
  /** NORMAL | ANTICIPO | FINAL_CON_ANTICIPO */
  tipoFactura?: string;
  facturaAnticipoId?: number | null;
  numeroFacturaAnticipo?: string | null;
  importeAnticipoDescontado?: number | null;
  anioFactura?: number;
  numeroSecuencial?: number;
  anulada?: boolean;
  fechaAnulacion?: string | null;
  motivoAnulacion?: string | null;
  cobros?: FacturaCobro[];
  /** Avisos del último guardado. Vacío si no se ha perdido ninguna base neta. */
  avisos?: string[];
}

export interface FacturaRequest {
  clienteId: number;
  presupuestoId?: number;
  items: FacturaItemRequest[];
  numeroFactura?: string;
  /** Obligatoria en la API (ISO 8601 fecha). */
  fechaExpedicion: string;
  fechaOperacion?: string;
  fechaVencimiento?: string;
  regimenFiscal?: string;
  condicionesPago?: string;
  metodoPago?: string;
  estadoPago?: string;
  montoCobrado?: number;
  notas?: string;
  ivaHabilitado?: boolean;
}
