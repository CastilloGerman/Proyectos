package com.appgestion.api.integration.facturacion;

import com.appgestion.api.AppGestionApiApplication;
import com.appgestion.api.service.PaymentLinkResult;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Con la bandera encendida el comportamiento es el de siempre (Stripe mockeado). */
@SpringBootTest(classes = AppGestionApiApplication.class, properties = "app.facturas.payment-link-enabled=true")
@ActiveProfiles("test")
@Transactional
class FacturaPaymentLinkActivadoTest extends FacturaPaymentLinkTestBase {

    private static final String URL = "https://checkout.stripe.test/c/pay/cs_test_nuevo";

    @Test
    void generarEnlace_devuelve200ConUrl_yLoGuarda() throws Exception {
        long id = crearFactura();
        when(stripeService.createFacturaCheckoutUrl(anyString(), anyLong(), anyString()))
                .thenReturn(new PaymentLinkResult("cs_test_nuevo", URL));

        mockMvc.perform(post("/facturas/{id}/payment-link", id)
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.paymentLinkUrl").value(URL))
                .andExpect(jsonPath("$.paymentLinkEnabled").value(true));

        var factura = facturaRepository.findById(id).orElseThrow();
        verify(stripeService).createFacturaCheckoutUrl(eq(factura.getNumeroFactura()), eq(12100L), eq(String.valueOf(id)));
        assertThat(factura.getPaymentLinkId()).isEqualTo("cs_test_nuevo");
        assertThat(factura.getPaymentLinkUrl()).isEqualTo(URL);
    }

    @Test
    void facturaConEnlaceGuardado_loExpone_yNoGeneraOtro() throws Exception {
        long id = crearFactura();
        guardarEnlaceAntiguo(id, "https://checkout.stripe.test/antiguo");

        mockMvc.perform(get("/facturas/{id}", id)
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentLinkEnabled").value(true))
                .andExpect(jsonPath("$.paymentLinkUrl").value("https://checkout.stripe.test/antiguo"));

        mockMvc.perform(post("/facturas/{id}/payment-link", id)
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentLinkUrl").value("https://checkout.stripe.test/antiguo"));

        verifyNoInteractions(stripeService);
    }
}
