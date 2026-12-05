package com.appgestion.api.service;

import com.appgestion.api.domain.entity.Factura;
import com.appgestion.api.domain.enums.TipoFactura;

import java.math.BigDecimal;

/**
 * La factura final con anticipo ya lleva solo la base remanente, así que su total es base + IVA.
 * Las emitidas antes guardaron total = base + IVA − anticipo y quedan marcadas con
 * {@link Factura#CALCULO_VERSION_ANTIGUA} (columna {@code calculo_version}, migración V49).
 * El cálculo en marcha mira esa marca y no los importes.
 */
final class FacturaFinalAnticipo {

    static final BigDecimal TOLERANCIA = new BigDecimal("0.01");

    private FacturaFinalAnticipo() {
    }

    static boolean esFormulaAntigua(Factura factura) {
        return factura.getTipoFactura() == TipoFactura.FINAL_CON_ANTICIPO
                && factura.getCalculoVersion() == Factura.CALCULO_VERSION_ANTIGUA;
    }

    /**
     * Regla de un solo uso, la misma que el {@code UPDATE} de V49: clasifica filas ya guardadas.
     * Una diferencia de hasta 1 céntimo cuenta como la fórmula antigua. Por encima, no se marca,
     * para no tratar como antigua una factura cuyo total se editó a mano.
     */
    static boolean encajaEnFormulaAntigua(double subtotal, double iva, double total, BigDecimal anticipo) {
        if (anticipo == null || anticipo.compareTo(TOLERANCIA) <= 0) {
            return false;
        }
        BigDecimal esperado = BigDecimal.valueOf(subtotal).add(BigDecimal.valueOf(iva)).subtract(anticipo);
        return BigDecimal.valueOf(total).subtract(esperado).abs().compareTo(TOLERANCIA) <= 0;
    }
}
