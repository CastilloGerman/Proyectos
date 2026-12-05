package com.appgestion.api.integration.pdf;

import com.appgestion.api.AppGestionApiApplication;
import com.appgestion.api.constant.PresupuestoEstado;
import com.appgestion.api.domain.enums.FiscalCriterioImputacion;
import com.appgestion.api.dto.response.Modelo303ResumenResponse;
import com.appgestion.api.integration.facturacion.FacturaIntegrationTestSupport;
import com.appgestion.api.integration.facturacion.FacturacionAuth;
import com.appgestion.api.integration.presupuesto.PresupuestoIntegrationAuth;
import com.appgestion.api.integration.presupuesto.PresupuestoIntegrationTestSupport;
import com.appgestion.api.repository.ClienteRepository;
import com.appgestion.api.repository.EmpresaRepository;
import com.appgestion.api.repository.OrganizationRepository;
import com.appgestion.api.repository.UsuarioRepository;
import com.appgestion.api.service.FiscalPdfService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.openpdf.text.pdf.PdfReader;
import org.openpdf.text.pdf.parser.PdfTextExtractor;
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

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * P0.1b: fija la versión PDF 1.7 en factura, presupuesto y modelo 303.
 *
 * <p>Comprueba la cabecera real del documento, que {@link PdfReader} puede abrirlo y que el
 * contenido y el número de páginas siguen intactos.</p>
 */
@SpringBootTest(classes = AppGestionApiApplication.class)
@ActiveProfiles("test")
@Transactional
class PdfVersion17Test {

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
    private ObjectMapper objectMapper;
    @Autowired
    private FiscalPdfService fiscalPdfService;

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
    void pdfFacturaEmpiezaPorPdf17YSeLee() throws Exception {
        byte[] pdf = crearFacturaYDescargarPdf();

        assertPdf17(pdf, "FACTURA", "Servicio versión 1.7");
    }

    @Test
    void pdfPresupuestoEmpiezaPorPdf17YSeLee() throws Exception {
        byte[] pdf = crearPresupuestoYDescargarPdf();

        assertPdf17(pdf, "PRESUPUESTO", "Concepto test");
    }

    @Test
    void pdfFiscalEmpiezaPorPdf17YSeLee() throws Exception {
        byte[] pdf = fiscalPdfService.generarPdfModelo303(modelo303());

        assertPdf17(pdf, "Modelo 303", "Resumen de prueba de versión PDF");
    }

    private byte[] crearFacturaYDescargarPdf() throws Exception {
        String body = """
                {
                  "clienteId": %d,
                  "presupuestoId": null,
                  "items": [{"materialId": null, "tareaManual": "Servicio versión 1.7", "cantidad": 1.0, "precioUnitario": 200.0, "aplicaIva": true}],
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
                """.formatted(factScenario.clienteCompletoId(), LocalDate.of(2026, 12, 4));

        String json = mockMvc.perform(post("/facturas")
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long facturaId = objectMapper.readTree(json).get("id").asLong();

        MvcResult result = mockMvc.perform(get("/facturas/{id}/pdf", facturaId)
                        .with(FacturacionAuth.asUsuarioFacturacion(userDetailsService)))
                .andExpect(status().isOk())
                .andReturn();
        return result.getResponse().getContentAsByteArray();
    }

    private byte[] crearPresupuestoYDescargarPdf() throws Exception {
        String body = PresupuestoIntegrationTestSupport.presupuestoJson(
                presScenario.clienteCompletoId(), PresupuestoEstado.PENDIENTE, 200.0, 1.0);

        String json = mockMvc.perform(post("/presupuestos")
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long presupuestoId = objectMapper.readTree(json).get("id").asLong();

        MvcResult result = mockMvc.perform(get("/presupuestos/{id}/pdf", presupuestoId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService)))
                .andExpect(status().isOk())
                .andReturn();
        return result.getResponse().getContentAsByteArray();
    }

    private static Modelo303ResumenResponse modelo303() {
        return new Modelo303ResumenResponse(
                2026, 4,
                LocalDate.of(2026, 10, 1), LocalDate.of(2026, 12, 31),
                FiscalCriterioImputacion.DEVENGO, false,
                new BigDecimal("1000.00"), new BigDecimal("210.00"), new BigDecimal("50.00"),
                true, null, new BigDecimal("160.00"), true,
                3, 2, List.of(), "Resumen de prueba de versión PDF", List.of(),
                "Aviso legal de prueba", List.of(), BigDecimal.ZERO);
    }

    private static void assertPdf17(byte[] pdf, String... contenidosEsperados) throws Exception {
        assertThat(pdf).isNotEmpty();
        String header = new String(pdf, 0, Math.min(8, pdf.length), StandardCharsets.US_ASCII);
        assertThat(header).isEqualTo("%PDF-1.7");

        try (PdfReader reader = new PdfReader(pdf)) {
            assertThat(reader.getNumberOfPages()).isGreaterThanOrEqualTo(1);
            String texto = extraerTexto(reader);
            for (String esperado : contenidosEsperados) {
                assertThat(texto).contains(esperado);
            }
        }
    }

    private static String extraerTexto(PdfReader reader) throws Exception {
        StringBuilder out = new StringBuilder();
        PdfTextExtractor extractor = new PdfTextExtractor(reader);
        for (int i = 1; i <= reader.getNumberOfPages(); i++) {
            out.append(extractor.getTextFromPage(i)).append('\n');
        }
        return out.toString()
                .replace('\u00A0', ' ')
                .replaceAll("\\s+", " ")
                .trim();
    }
}
