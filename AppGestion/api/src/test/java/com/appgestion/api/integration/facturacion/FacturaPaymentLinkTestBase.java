package com.appgestion.api.integration.facturacion;

import com.appgestion.api.repository.ClienteRepository;
import com.appgestion.api.repository.EmpresaRepository;
import com.appgestion.api.repository.FacturaRepository;
import com.appgestion.api.repository.OrganizationRepository;
import com.appgestion.api.repository.UsuarioRepository;
import com.appgestion.api.service.StripeService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.time.LocalDate;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Base de los tests del enlace de pago de facturas: StripeService siempre es un mock (nunca se llama a Stripe). */
abstract class FacturaPaymentLinkTestBase {

    @Autowired
    protected WebApplicationContext webApplicationContext;
    @Autowired
    protected UserDetailsService userDetailsService;
    @Autowired
    protected OrganizationRepository organizationRepository;
    @Autowired
    protected UsuarioRepository usuarioRepository;
    @Autowired
    protected ClienteRepository clienteRepository;
    @Autowired
    protected EmpresaRepository empresaRepository;
    @Autowired
    protected FacturaRepository facturaRepository;
    @Autowired
    protected ObjectMapper objectMapper;

    @MockitoBean
    protected StripeService stripeService;

    protected MockMvc mockMvc;
    protected FacturaIntegrationTestSupport.Scenario scenario;

    @BeforeEach
    void setUpBase() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext)
                .apply(springSecurity())
                .build();
        scenario = FacturaIntegrationTestSupport.seed(
                organizationRepository, usuarioRepository, clienteRepository, empresaRepository);
    }

    /** Crea una factura de 100 € + 21 % IVA (121 €) y devuelve su id. */
    protected long crearFactura() throws Exception {
        String body = """
                {
                  "clienteId": %d,
                  "presupuestoId": null,
                  "items": [{"materialId": null, "tareaManual": "Línea", "cantidad": 1.0, "precioUnitario": 100.0, "aplicaIva": true}],
                  "numeroFactura": null,
                  "fechaExpedicion": "%s",
                  "fechaOperacion": null,
                  "fechaVencimiento": null,
                  "regimenFiscal": null,
                  "condicionesPago": null,
                  "metodoPago": "Transferencia",
                  "montoCobrado": null,
                  "notas": null,
                  "ivaHabilitado": true
                }
                """.formatted(scenario.clienteCompletoId(), LocalDate.now());
        String content = mockMvc.perform(post("/facturas")
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return objectMapper.readTree(content).get("id").asLong();
    }

    protected void guardarEnlaceAntiguo(long facturaId, String url) {
        var factura = facturaRepository.findById(facturaId).orElseThrow();
        factura.setPaymentLinkId("cs_test_antiguo");
        factura.setPaymentLinkUrl(url);
        facturaRepository.saveAndFlush(factura);
    }
}
