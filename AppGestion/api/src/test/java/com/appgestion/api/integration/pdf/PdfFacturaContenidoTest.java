package com.appgestion.api.integration.pdf;

import com.appgestion.api.AppGestionApiApplication;
import com.appgestion.api.constant.PresupuestoEstado;
import com.appgestion.api.domain.entity.Factura;
import com.appgestion.api.integration.facturacion.FacturaIntegrationTestSupport;
import com.appgestion.api.integration.facturacion.FacturacionAuth;
import com.appgestion.api.integration.presupuesto.PresupuestoIntegrationAuth;
import com.appgestion.api.integration.presupuesto.PresupuestoIntegrationTestSupport;
import com.appgestion.api.repository.ClienteRepository;
import com.appgestion.api.repository.EmpresaRepository;
import com.appgestion.api.repository.FacturaRepository;
import com.appgestion.api.repository.OrganizationRepository;
import com.appgestion.api.repository.UsuarioRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openpdf.text.pdf.PdfReader;
import org.openpdf.text.pdf.parser.PdfTextExtractor;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(classes = AppGestionApiApplication.class)
@ActiveProfiles("test")
@Transactional
class PdfFacturaContenidoTest {

    @Autowired
    private WebApplicationContext webApplicationContext;
    @Autowired
    private UserDetailsService userDetailsService;
    @Autowired
    private OrganizationRepository organizationRepository;
    @Autowired
    private UsuarioRepository usuarioRepository;
    @Autowired
    private ClienteRepository clienteRepository;
    @Autowired
    private EmpresaRepository empresaRepository;
    @Autowired
    private FacturaRepository facturaRepository;
    @Autowired
    private ObjectMapper objectMapper;

    private MockMvc mockMvc;
    private FacturaIntegrationTestSupport.Scenario factScenario;
    private PresupuestoIntegrationTestSupport.Scenario presScenario;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext)
                .apply(springSecurity())
                .build();
        factScenario = FacturaIntegrationTestSupport.seed(
                organizationRepository, usuarioRepository, clienteRepository, empresaRepository);
        presScenario = PresupuestoIntegrationTestSupport.seed(
                organizationRepository, usuarioRepository, clienteRepository, empresaRepository);
    }

    @Test
    void pdfFacturaEmitida_conservaImportesDeCabecera() throws Exception {
        String body = """
                {
                  "clienteId": %d,
                  "presupuestoId": null,
                  "items": [
                    {"materialId": null, "tareaManual": "L1", "cantidad": 1.0, "precioUnitario": 10.01, "aplicaIva": true, "tipoIva": 21},
                    {"materialId": null, "tareaManual": "L2", "cantidad": 1.0, "precioUnitario": 10.01, "aplicaIva": true, "tipoIva": 21},
                    {"materialId": null, "tareaManual": "L3", "cantidad": 1.0, "precioUnitario": 10.01, "aplicaIva": true, "tipoIva": 21},
                    {"materialId": null, "tareaManual": "L4", "cantidad": 1.0, "precioUnitario": 10.01, "aplicaIva": true, "tipoIva": 21},
                    {"materialId": null, "tareaManual": "L5", "cantidad": 1.0, "precioUnitario": 10.01, "aplicaIva": true, "tipoIva": 21},
                    {"materialId": null, "tareaManual": "L6", "cantidad": 1.0, "precioUnitario": 10.01, "aplicaIva": true, "tipoIva": 21},
                    {"materialId": null, "tareaManual": "L7", "cantidad": 1.0, "precioUnitario": 10.01, "aplicaIva": true, "tipoIva": 21},
                    {"materialId": null, "tareaManual": "L8", "cantidad": 1.0, "precioUnitario": 10.01, "aplicaIva": true, "tipoIva": 21},
                    {"materialId": null, "tareaManual": "L9", "cantidad": 1.0, "precioUnitario": 10.01, "aplicaIva": true, "tipoIva": 21},
                    {"materialId": null, "tareaManual": "L10", "cantidad": 1.0, "precioUnitario": 10.01, "aplicaIva": true, "tipoIva": 21}
                  ],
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
                """.formatted(factScenario.clienteCompletoId(), LocalDate.of(2026, 2, 2));
        String json = mockMvc.perform(post("/facturas")
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long facturaId = objectMapper.readTree(json).get("id").asLong();

        String text = descargarTextoFacturaPdf(facturaId);

        assertThat(text).containsPattern("100[.,]10");
        assertThat(text).containsPattern("21[.,]02");
        assertThat(text).containsPattern("121[.,]12");
        assertThat(text).contains("IVA (21%):");
    }

    @Test
    void pdfFacturaExenta_noInventaCuota() throws Exception {
        String body = """
                {
                  "clienteId": %d,
                  "presupuestoId": null,
                  "items": [{"materialId": null, "tareaManual": "Exenta", "cantidad": 1.0, "precioUnitario": 80.0, "aplicaIva": false, "tipoIva": 0}],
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
                """.formatted(factScenario.clienteCompletoId(), LocalDate.of(2026, 2, 3));
        String json = mockMvc.perform(post("/facturas")
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long facturaId = objectMapper.readTree(json).get("id").asLong();

        String text = descargarTextoFacturaPdf(facturaId);

        assertThat(text).containsPattern("80[.,]00");
        assertThat(text).doesNotContain("IVA (21%):");
        assertThat(text).contains("0%");
    }

    @Test
    void pdfFactura_contieneFechaExpedicion_formatoDdMmYyyy() throws Exception {
        LocalDate fecha = LocalDate.of(2026, 4, 14);
        long facturaId = crearFacturaBasica(factScenario.clienteCompletoId(), fecha);

        String text = descargarTextoFacturaPdf(facturaId);

        assertThat(text).contains("Fecha de expedición:");
        assertThat(text).contains("14/04/2026");
    }

    @Test
    void pdfFactura_noContieneEstadoNiNoPagada() throws Exception {
        long facturaId = crearFacturaBasica(factScenario.clienteCompletoId(), LocalDate.of(2026, 5, 5));

        String text = descargarTextoFacturaPdf(facturaId);

        assertThat(text).doesNotContain("Estado:");
        assertThat(text).doesNotContain("No Pagada");
    }

    @Test
    void pdfFactura_conIban_muestraSeccionDatosBancarios() throws Exception {
        mockMvc.perform(patch("/config/empresa/metodos-cobro")
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "ibanCuenta": "ES9121000418450200051332",
                                  "titularCuenta": "Autonomo B8",
                                  "nombreBanco": "Banco Demo"
                                }
                                """))
                .andExpect(status().isOk());

        long facturaId = crearFacturaBasica(factScenario.clienteCompletoId(), LocalDate.now());

        String text = descargarTextoFacturaPdf(facturaId);

        assertThat(text).contains("DATOS BANCARIOS");
        assertThat(text).contains("IBAN");
    }

    @Test
    void pdfFactura_sinIban_noMuestraSeccionDatosBancarios() throws Exception {
        long facturaId = crearFacturaBasica(factScenario.clienteCompletoId(), LocalDate.now());

        String text = descargarTextoFacturaPdf(facturaId);

        assertThat(text).doesNotContain("DATOS BANCARIOS");
    }

    @Test
    void pdfFacturaFinalConAnticipo_totalEsBaseMasIva_yAnticipoSoloInformativo() throws Exception {
        FacturaFinal ff = crearFacturaFinalConAnticipo300();

        String text = descargarTextoFacturaPdfConAuthPresupuestos(ff.id());

        assertThat(text).doesNotContain("(-) Anticipo facturado");
        assertThat(text).doesNotContain("Total a pagar");
        assertThat(text).containsPattern("TOTAL \\(EUR\\):\\s?910[.,]00 €");
        assertThat(text).containsPattern("Anticipo de 300[.,]00 € \\(IVA incluido\\) ya facturado mediante "
                + Pattern.quote(ff.referenciaAnticipo()));
        assertThat(text).contains("Esta factura incluye solo el importe restante.");
    }

    /** Factura final emitida antes de la corrección (total guardado = base + IVA − anticipo): el PDF no cambia. */
    @Test
    void pdfFacturaFinalAntigua_conservaElDescuentoDelAnticipoYElTotalGuardado() throws Exception {
        FacturaFinal ff = crearFacturaFinalConAnticipo300();
        Factura guardada = facturaRepository.findById(ff.id()).orElseThrow();
        guardada.setCalculoVersion(Factura.CALCULO_VERSION_ANTIGUA);
        guardada.setTotal(610.0);
        facturaRepository.saveAndFlush(guardada);

        String text = descargarTextoFacturaPdfConAuthPresupuestos(ff.id());

        assertThat(text).containsPattern("Subtotal \\(remanente\\):\\s?910[.,]00 €");
        assertThat(text).containsPattern("\\(-\\) Anticipo facturado " + Pattern.quote(ff.referenciaAnticipo())
                + ":\\s?- 300[.,]00 €");
        assertThat(text).containsPattern("Total a pagar:\\s?610[.,]00 €");
        assertThat(text).contains("Anticipo facturado mediante " + ff.referenciaAnticipo());
        assertThat(text).doesNotContain("Esta factura incluye solo el importe restante.");
    }

    private record FacturaFinal(long id, String referenciaAnticipo) {
    }

    private FacturaFinal crearFacturaFinalConAnticipo300() throws Exception {
        String presBody = PresupuestoIntegrationTestSupport.presupuestoJson(
                presScenario.clienteCompletoId(), PresupuestoEstado.ACEPTADO, 1000.0, 1.0);
        String presJson = mockMvc.perform(post("/presupuestos")
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(presBody))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        long presId = objectMapper.readTree(presJson).get("id").asLong();

        mockMvc.perform(post("/presupuestos/{id}/anticipo", presId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"importeAnticipo": 300, "fechaAnticipo": "2026-04-10"}
                                """))
                .andExpect(status().isOk());

        String faJson = mockMvc.perform(post("/presupuestos/{id}/factura-anticipo", presId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        String referenciaAnticipo = objectMapper.readTree(faJson).path("numeroFactura").asText("");

        String ffJson = mockMvc.perform(post("/presupuestos/{id}/factura-final", presId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return new FacturaFinal(objectMapper.readTree(ffJson).get("id").asLong(), referenciaAnticipo);
    }

    private long crearFacturaBasica(long clienteId, LocalDate fechaExpedicion) throws Exception {
        String response = mockMvc.perform(post("/facturas")
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(facturaJson(clienteId, fechaExpedicion)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return objectMapper.readTree(response).get("id").asLong();
    }

    private String descargarTextoFacturaPdf(long facturaId) throws Exception {
        MvcResult result = mockMvc.perform(get("/facturas/{id}/pdf", facturaId)
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService)))
                .andExpect(status().isOk())
                .andReturn();

        byte[] pdfBytes = result.getResponse().getContentAsByteArray();
        return normalize(extractPdfText(pdfBytes));
    }

    private String descargarTextoFacturaPdfConAuthPresupuestos(long facturaId) throws Exception {
        MvcResult result = mockMvc.perform(get("/facturas/{id}/pdf", facturaId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService)))
                .andExpect(status().isOk())
                .andReturn();

        byte[] pdfBytes = result.getResponse().getContentAsByteArray();
        return normalize(extractPdfText(pdfBytes));
    }

    private static String facturaJson(long clienteId, LocalDate fechaExpedicion) {
        return """
                {
                  "clienteId": %d,
                  "presupuestoId": null,
                  "items": [{"materialId": null, "tareaManual": "Servicio PDF B8", "cantidad": 1.0, "precioUnitario": 200.0, "aplicaIva": true}],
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
                """.formatted(clienteId, fechaExpedicion);
    }

    private static String extractPdfText(byte[] pdfBytes) throws Exception {
        try (PdfReader reader = new PdfReader(pdfBytes)) {
            StringBuilder out = new StringBuilder();
            PdfTextExtractor extractor = new PdfTextExtractor(reader);
            for (int i = 1; i <= reader.getNumberOfPages(); i++) {
                out.append(extractor.getTextFromPage(i)).append('\n');
            }
            return out.toString();
        }
    }

    private static String normalize(String text) {
        return new String(text.getBytes(StandardCharsets.UTF_8), StandardCharsets.UTF_8)
                .replace('\u00A0', ' ')
                .replaceAll("\\s+", " ")
                .trim();
    }
}
