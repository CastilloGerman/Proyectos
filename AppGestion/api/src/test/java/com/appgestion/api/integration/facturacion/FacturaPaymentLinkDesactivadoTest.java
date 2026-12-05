package com.appgestion.api.integration.facturacion;

import com.appgestion.api.AppGestionApiApplication;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Sin configurar {@code app.facturas.payment-link-enabled}: la función está desactivada por defecto. */
@SpringBootTest(classes = AppGestionApiApplication.class)
@ActiveProfiles("test")
@Transactional
class FacturaPaymentLinkDesactivadoTest extends FacturaPaymentLinkTestBase {

    @Test
    void generarEnlace_responde410ConMensaje_yNoLlamaAStripe() throws Exception {
        long id = crearFactura();

        mockMvc.perform(post("/facturas/{id}/payment-link", id)
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService)))
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.status").value(410))
                .andExpect(jsonPath("$.message").value("El enlace de pago de facturas no está disponible."));

        verifyNoInteractions(stripeService);
        assertThat(facturaRepository.findById(id).orElseThrow().getPaymentLinkUrl()).isNull();
    }

    @Test
    void facturaConEnlaceGuardado_noLoExpone_peroLoConservaEnBd() throws Exception {
        long id = crearFactura();
        guardarEnlaceAntiguo(id, "https://checkout.stripe.test/antiguo");

        mockMvc.perform(get("/facturas/{id}", id)
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentLinkEnabled").value(false))
                .andExpect(jsonPath("$.paymentLinkUrl").value(nullValue()));

        mockMvc.perform(post("/facturas/{id}/payment-link", id)
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService)))
                .andExpect(status().isGone());

        verifyNoInteractions(stripeService);
        assertThat(facturaRepository.findById(id).orElseThrow().getPaymentLinkUrl())
                .isEqualTo("https://checkout.stripe.test/antiguo");
    }

    @Test
    void listado_reflejaFuncionDesactivada() throws Exception {
        crearFactura();

        mockMvc.perform(get("/facturas")
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].paymentLinkEnabled").value(false));
    }
}
