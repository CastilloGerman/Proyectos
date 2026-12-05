package com.appgestion.api.dto.response;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record FacturaResponse(
        Long id,
        String numeroFactura,
        Long clienteId,
        String clienteNombre,
        String clienteEmail,
        Long presupuestoId,
        LocalDateTime fechaCreacion,
        LocalDate fechaExpedicion,
        LocalDate fechaOperacion,
        LocalDate fechaVencimiento,
        Double subtotal,
        Double iva,
        Double total,
        Boolean ivaHabilitado,
        String regimenFiscal,
        String condicionesPago,
        String metodoPago,
        String estadoPago,
        Double montoCobrado,
        String notas,
        List<FacturaItemResponse> items,
        /** Null si la función de enlace de pago está desactivada, aunque haya un enlace guardado. */
        String paymentLinkUrl,
        /** Refleja {@code app.facturas.payment-link-enabled}; el formulario oculta la sección si es false. */
        boolean paymentLinkEnabled,
        String tipoFactura,
        Long facturaAnticipoId,
        String numeroFacturaAnticipo,
        Double importeAnticipoDescontado,
        Integer anioFactura,
        Integer numeroSecuencial,
        Boolean anulada,
        LocalDate fechaAnulacion,
        String motivoAnulacion,
        List<FacturaCobroResponse> cobros,
        /** Vacía si el guardado no ha tenido que descartar una base neta. */
        List<String> avisos
) {}
