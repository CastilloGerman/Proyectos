package com.appgestion.api.integration.pdf;

import com.appgestion.api.AppGestionApiApplication;
import com.appgestion.api.domain.entity.Empresa;
import com.appgestion.api.integration.facturacion.FacturaIntegrationTestSupport;
import com.appgestion.api.integration.facturacion.FacturacionAuth;
import com.appgestion.api.repository.ClienteRepository;
import com.appgestion.api.repository.EmpresaRepository;
import com.appgestion.api.repository.OrganizationRepository;
import com.appgestion.api.repository.UsuarioRepository;
import com.appgestion.api.util.LogoImageValidator;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.openpdf.text.pdf.PdfDictionary;
import org.openpdf.text.pdf.PdfName;
import org.openpdf.text.pdf.PdfObject;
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

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * P0.1: regresión de logos de usuario en PDFs con OpenPDF 3.0.7.
 *
 * <p>Cubre formatos admitidos por {@link LogoImageValidator}, el límite de píxeles y el caso de
 * imagen con cabecera válida pero cuerpo truncado. El objetivo del caso corrupto es que el PDF
 * siga siendo válido y omita el logo, nunca un 500 ni un PDF roto.</p>
 */
@SpringBootTest(classes = AppGestionApiApplication.class)
@ActiveProfiles("test")
@Transactional
class PdfLogoVariantesTest {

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

    private MockMvc mockMvc;
    private FacturaIntegrationTestSupport.Scenario scenario;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext)
                .apply(springSecurity())
                .build();
        scenario = FacturaIntegrationTestSupport.seed(
                organizationRepository, usuarioRepository, clienteRepository, empresaRepository);
    }

    static Stream<Arguments> variantesValidas() {
        return Stream.of(
                Arguments.of("PNG con alpha", "png-alpha.png"),
                Arguments.of("PNG entrelazado", "png-interlaced.png"),
                Arguments.of("JPEG progresivo", "jpeg-progressive.jpg"),
                Arguments.of("JPEG CMYK", "jpeg-cmyk.jpg"),
                Arguments.of("GIF", "gif.gif"),
                Arguments.of("PNG en el límite 4000x2000", "png-limit-4000x2000.png")
        );
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("variantesValidas")
    void varianteValidaGeneraPdfConLogoYContenido(String nombre, String fixture) throws Exception {
        byte[] logo = resource(fixture);
        assertThatCode(() -> LogoImageValidator.validar(logo))
                .as("El validador debe admitir %s", nombre)
                .doesNotThrowAnyException();

        setLogo(logo);
        byte[] pdf = crearFacturaYDescargarPdf();

        assertPdfValido(pdf);
        String text = extraerTexto(pdf);
        assertThat(text).contains("FACTURA");
        assertThat(text).contains("Servicio logo P0.1");
        assertThat(text).containsPattern("242[.,]00");
        assertThat(contieneImagen(pdf)).as("El PDF debe incrustar el logo (%s)", nombre).isTrue();
    }

    @Test
    void logoTruncadoSeOmiteSinRomperElPdf() throws Exception {
        setLogo(resource("png-truncated.png"));

        byte[] pdf = crearFacturaYDescargarPdf();

        assertPdfValido(pdf);
        assertThat(extraerTexto(pdf)).contains("FACTURA");
        assertThat(contieneImagen(pdf))
                .as("Un logo con cuerpo truncado debe omitirse, no romper el PDF")
                .isFalse();
    }

    @Test
    void imagenPorEncimaDelLimiteEsRechazada() throws Exception {
        BufferedImage tooWide = new BufferedImage(4001, 1, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageIO.write(tooWide, "png", baos);

        assertThatThrownBy(() -> LogoImageValidator.validar(baos.toByteArray()))
                .isInstanceOf(LogoImageValidator.InvalidLogoException.class)
                .hasMessageContaining("dimensiones");
    }

    private void setLogo(byte[] logo) {
        Empresa empresa = empresaRepository.findByUsuarioId(scenario.usuarioId()).orElseThrow();
        empresa.setLogoImagen(logo);
        empresaRepository.save(empresa);
    }

    private byte[] crearFacturaYDescargarPdf() throws Exception {
        String body = """
                {
                  "clienteId": %d,
                  "presupuestoId": null,
                  "items": [{"materialId": null, "tareaManual": "Servicio logo P0.1", "cantidad": 1.0, "precioUnitario": 200.0, "aplicaIva": true}],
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
                """.formatted(scenario.clienteCompletoId(), LocalDate.of(2026, 12, 4));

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

    private static byte[] resource(String name) throws Exception {
        try (var in = PdfLogoVariantesTest.class.getResourceAsStream("/pdf-logos/" + name)) {
            if (in == null) {
                throw new IllegalStateException("No se encontró el fixture " + name);
            }
            return in.readAllBytes();
        }
    }

    private static void assertPdfValido(byte[] pdf) throws Exception {
        assertThat(pdf).isNotEmpty();
        assertThat(new String(pdf, 0, Math.min(8, pdf.length), StandardCharsets.US_ASCII)).startsWith("%PDF-");
        try (PdfReader reader = new PdfReader(pdf)) {
            assertThat(reader.getNumberOfPages()).isGreaterThanOrEqualTo(1);
        }
    }

    private static String extraerTexto(byte[] pdf) throws Exception {
        try (PdfReader reader = new PdfReader(pdf)) {
            StringBuilder out = new StringBuilder();
            PdfTextExtractor extractor = new PdfTextExtractor(reader);
            for (int i = 1; i <= reader.getNumberOfPages(); i++) {
                out.append(extractor.getTextFromPage(i)).append('\n');
            }
            return new String(out.toString().getBytes(StandardCharsets.UTF_8), StandardCharsets.UTF_8)
                    .replace('\u00A0', ' ')
                    .replaceAll("\\s+", " ")
                    .trim();
        }
    }

    private static boolean contieneImagen(byte[] pdf) throws Exception {
        try (PdfReader reader = new PdfReader(pdf)) {
            for (int i = 1; i <= reader.getNumberOfPages(); i++) {
                PdfDictionary page = reader.getPageN(i);
                PdfDictionary resources = page.getAsDict(PdfName.RESOURCES);
                if (resources == null) {
                    continue;
                }
                PdfDictionary xobjects = resources.getAsDict(PdfName.XOBJECT);
                if (xobjects == null) {
                    continue;
                }
                for (PdfName key : xobjects.getKeys()) {
                    PdfObject object = xobjects.getDirectObject(key);
                    if (object instanceof PdfDictionary dict
                            && PdfName.IMAGE.equals(dict.getAsName(PdfName.SUBTYPE))) {
                        return true;
                    }
                }
            }
        }
        return false;
    }
}
