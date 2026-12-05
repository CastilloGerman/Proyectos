package com.appgestion.api.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * La clasificación por importes solo vive en la migración V49. Estos casos fijan el límite de 1 céntimo:
 * redondeo, varias líneas, IVA mixto, descuento y un total editado a mano.
 */
class FacturaFinalAnticipoTest {

    @Test
    void formulaExacta_seMarcaComoAntigua() {
        assertThat(encaja("752.07", "157.93", "610.00", "300.00")).isTrue();
    }

    @Test
    void formulaActual_noSeMarca() {
        assertThat(encaja("752.07", "157.93", "910.00", "300.00")).isFalse();
    }

    @Test
    void diferenciaDeUnCentimo_seMarca_yDeDos_no() {
        assertThat(encaja("752.07", "157.93", "610.01", "300.00")).isTrue();
        assertThat(encaja("752.07", "157.93", "609.99", "300.00")).isTrue();
        assertThat(encaja("752.07", "157.93", "610.02", "300.00")).isFalse();
    }

    @Test
    void anticipoDeUnCentimoOMenos_noSeMarca() {
        assertThat(encaja("10.00", "2.10", "12.09", "0.01")).isFalse();
        assertThat(encaja("10.00", "2.10", "12.08", "0.02")).isTrue();
    }

    @Test
    void variasLineas_usaLaSumaDeCabecera() {
        // 100,01 + 50,02 de base y 21,01 + 10,50 de IVA; el anticipo es 40.
        assertThat(encaja("150.03", "31.51", "141.54", "40.00")).isTrue();
        assertThat(encaja("150.03", "31.51", "181.54", "40.00")).isFalse();
    }

    @Test
    void ivaMixto_yDescuento_seJuzganPorLaCabecera() {
        // Bases 100 al 21 % y 100 al 10 %: IVA 31. Anticipo 50. Total antiguo 181.
        assertThat(encaja("200.00", "31.00", "181.00", "50.00")).isTrue();
        // Base ya descontada 90, IVA 18,90, anticipo 20. Total antiguo 88,90.
        assertThat(encaja("90.00", "18.90", "88.90", "20.00")).isTrue();
    }

    @Test
    void totalEditadoAMano_noSeMarca() {
        assertThat(encaja("752.07", "157.93", "700.00", "300.00")).isFalse();
        assertThat(encaja("752.07", "157.93", "610.00", null)).isFalse();
    }

    @Test
    void laMigracionUsaLaMismaRegla() throws Exception {
        try (var in = getClass().getClassLoader().getResourceAsStream("db/migration/V49__factura_calculo_version.sql")) {
            assertThat(in).isNotNull();
            String sql = new String(in.readAllBytes(), StandardCharsets.UTF_8);
            assertThat(sql).contains("SET calculo_version = 1");
            assertThat(sql).contains("importe_anticipo_descontado > 0.01");
            assertThat(sql).contains("<= 0.01");
            assertThat(sql).contains("COALESCE(subtotal, 0) + COALESCE(iva, 0) - importe_anticipo_descontado");
        }
    }

    private static boolean encaja(String subtotal, String iva, String total, String anticipo) {
        return FacturaFinalAnticipo.encajaEnFormulaAntigua(
                Double.parseDouble(subtotal),
                Double.parseDouble(iva),
                Double.parseDouble(total),
                anticipo == null ? null : new BigDecimal(anticipo));
    }
}
