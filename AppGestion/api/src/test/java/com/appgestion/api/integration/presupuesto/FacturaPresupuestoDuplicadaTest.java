package com.appgestion.api.integration.presupuesto;

import com.appgestion.api.AppGestionApiApplication;
import com.appgestion.api.constant.PresupuestoEstado;
import com.appgestion.api.repository.ClienteRepository;
import com.appgestion.api.repository.EmpresaRepository;
import com.appgestion.api.repository.OrganizationRepository;
import com.appgestion.api.repository.UsuarioRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import java.time.LocalDate;

import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * POST /facturas con presupuestoId debe aplicar las mismas reglas que POST /presupuestos/{id}/factura.
 */
@SpringBootTest(classes = AppGestionApiApplication.class)
@ActiveProfiles("test")
@Transactional
class FacturaPresupuestoDuplicadaTest {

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
    private PresupuestoIntegrationTestSupport.Scenario scenario;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext)
                .apply(springSecurity())
                .build();
        scenario = PresupuestoIntegrationTestSupport.seed(
                organizationRepository, usuarioRepository, clienteRepository, empresaRepository);
    }

    @Test
    void crearFacturaManual_conPresupuestoYaFacturado_devuelve400() throws Exception {
        long presId = crearPresupuesto(PresupuestoEstado.ACEPTADO);
        mockMvc.perform(post("/presupuestos/{id}/factura", presId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService)))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/facturas")
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(facturaJson(presId)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void crearFacturaManual_conPresupuestoConAnticipo_devuelve400() throws Exception {
        long presId = crearPresupuesto(PresupuestoEstado.ACEPTADO);
        mockMvc.perform(post("/presupuestos/{id}/anticipo", presId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"importeAnticipo\": 100, \"fechaAnticipo\": \"%s\"}".formatted(LocalDate.now())))
                .andExpect(status().isOk());

        mockMvc.perform(post("/facturas")
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(facturaJson(presId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "Este presupuesto tiene un anticipo; usa la factura final desde el presupuesto"));
    }

    @Test
    void crearFacturaManual_conPresupuestoRechazado_devuelve400() throws Exception {
        long presId = crearPresupuesto(PresupuestoEstado.RECHAZADO);

        mockMvc.perform(post("/facturas")
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(facturaJson(presId)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void editarFactura_cambiandoAPresupuestoYaFacturado_devuelve400() throws Exception {
        long presFacturado = crearPresupuesto(PresupuestoEstado.ACEPTADO);
        facturarPresupuesto(presFacturado);
        long presOtro = crearPresupuesto(PresupuestoEstado.ACEPTADO);
        long facturaOtra = facturarPresupuesto(presOtro);

        mockMvc.perform(put("/facturas/{id}", facturaOtra)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(facturaJson(presFacturado)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void editarFactura_sinCambiarPresupuesto_conservaEstadoEnEjecucion() throws Exception {
        long presId = crearPresupuesto(PresupuestoEstado.ACEPTADO);
        long facturaId = facturarPresupuesto(presId);
        mockMvc.perform(patch("/presupuestos/{id}/estado", presId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"estado\":\"En ejecución\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(put("/facturas/{id}", facturaId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(facturaJson(presId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.presupuestoId").value(presId));

        mockMvc.perform(get("/presupuestos/{id}", presId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value(PresupuestoEstado.EN_EJECUCION));
    }

    @Test
    void editarFacturaAnticipoYFinal_mismoPresupuesto_devuelve200_ySinPresupuesto_devuelve400() throws Exception {
        long presId = crearPresupuesto(PresupuestoEstado.ACEPTADO);
        registrarAnticipo(presId, 50);
        long anticipoId = idDe(postCreado("/presupuestos/" + presId + "/factura-anticipo", null));
        long finalId = idDe(postCreado("/presupuestos/" + presId + "/factura-final", null));

        for (long facturaId : new long[] {anticipoId, finalId}) {
            String antes = leerFactura(facturaId);
            double totalAntes = objectMapper.readTree(antes).get("total").asDouble();

            mockMvc.perform(put("/facturas/{id}", facturaId)
                            .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(cuerpoReenvio(antes, presId, true)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.presupuestoId").value(presId))
                    .andExpect(jsonPath("$.total").value(totalAntes));

            mockMvc.perform(put("/facturas/{id}", facturaId)
                            .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(cuerpoReenvio(antes, null, false)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value(
                            "No se puede cambiar ni quitar el presupuesto de una factura de anticipo o factura final"));

            long otro = crearPresupuesto(PresupuestoEstado.ACEPTADO);
            mockMvc.perform(put("/facturas/{id}", facturaId)
                            .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(cuerpoReenvio(antes, otro, true)))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    void editarFacturaNormal_sinPresupuesto_laDesvinculaYNoTocaElEstado() throws Exception {
        long presId = crearPresupuesto(PresupuestoEstado.ACEPTADO);
        long facturaId = facturarPresupuesto(presId);
        mockMvc.perform(patch("/presupuestos/{id}/estado", presId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"estado\":\"En ejecución\"}"))
                .andExpect(status().isOk());

        String antes = leerFactura(facturaId);
        mockMvc.perform(put("/facturas/{id}", facturaId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoReenvio(antes, null, false)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.presupuestoId").value(nullValue()));

        mockMvc.perform(get("/presupuestos/{id}", presId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value(PresupuestoEstado.EN_EJECUCION));
    }

    private void registrarAnticipo(long presId, int importe) throws Exception {
        mockMvc.perform(post("/presupuestos/{id}/anticipo", presId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"importeAnticipo\": %d, \"fechaAnticipo\": \"%s\"}".formatted(importe, LocalDate.now())))
                .andExpect(status().isOk());
    }

    private String postCreado(String path, String body) throws Exception {
        var request = post(path).with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService));
        if (body != null) {
            request = request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mockMvc.perform(request)
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
    }

    private String leerFactura(long facturaId) throws Exception {
        return mockMvc.perform(get("/facturas/{id}", facturaId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService)))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
    }

    private long idDe(String json) throws Exception {
        return objectMapper.readTree(json).get("id").asLong();
    }

    /** Reenvía la factura tal como la devuelve el GET. Sin presupuestoId imita el formulario cuando el campo va vacío. */
    private String cuerpoReenvio(String facturaJson, Long presupuestoId, boolean incluirPresupuesto) throws Exception {
        JsonNode f = objectMapper.readTree(facturaJson);
        ObjectNode body = objectMapper.createObjectNode();
        body.put("clienteId", f.get("clienteId").asLong());
        if (incluirPresupuesto && presupuestoId != null) {
            body.put("presupuestoId", presupuestoId);
        }
        ArrayNode items = body.putArray("items");
        for (JsonNode it : f.get("items")) {
            ObjectNode item = items.addObject();
            if (it.hasNonNull("id")) {
                item.put("id", it.get("id").asLong());
            }
            if (it.hasNonNull("materialId")) {
                item.put("materialId", it.get("materialId").asLong());
            } else {
                item.put("tareaManual", it.path("descripcion").asText(""));
            }
            item.put("cantidad", it.get("cantidad").asDouble());
            item.put("precioUnitario", it.get("precioUnitario").asDouble());
            item.put("aplicaIva", it.path("aplicaIva").asBoolean(true));
            if (it.hasNonNull("tipoIva")) {
                item.put("tipoIva", it.get("tipoIva").asInt());
            }
        }
        copyText(body, f, "numeroFactura");
        copyText(body, f, "fechaExpedicion");
        copyText(body, f, "fechaOperacion");
        copyText(body, f, "fechaVencimiento");
        copyText(body, f, "regimenFiscal");
        copyText(body, f, "condicionesPago");
        copyText(body, f, "metodoPago");
        copyText(body, f, "estadoPago");
        copyText(body, f, "notas");
        if (f.hasNonNull("montoCobrado")) {
            body.put("montoCobrado", f.get("montoCobrado").asDouble());
        }
        if (f.hasNonNull("ivaHabilitado")) {
            body.put("ivaHabilitado", f.get("ivaHabilitado").asBoolean());
        }
        return objectMapper.writeValueAsString(body);
    }

    private static void copyText(ObjectNode body, JsonNode from, String field) {
        if (from.hasNonNull(field) && !from.get(field).asText().isBlank()) {
            body.put(field, from.get(field).asText());
        }
    }

    private long facturarPresupuesto(long presId) throws Exception {
        String res = mockMvc.perform(post("/presupuestos/{id}/factura", presId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return objectMapper.readTree(res).get("id").asLong();
    }

    private long crearPresupuesto(String estado) throws Exception {
        String res = mockMvc.perform(post("/presupuestos")
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(PresupuestoIntegrationTestSupport.presupuestoJson(
                                scenario.clienteCompletoId(), estado, 100.0, 1.0)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return objectMapper.readTree(res).get("id").asLong();
    }

    private String facturaJson(long presupuestoId) {
        return """
                {
                  "clienteId": %d,
                  "presupuestoId": %d,
                  "items": [{"materialId": null, "tareaManual": "Concepto test", "cantidad": 1.0, "precioUnitario": 100.0, "aplicaIva": true}],
                  "numeroFactura": null,
                  "fechaExpedicion": "%s",
                  "metodoPago": "Transferencia",
                  "estadoPago": "No Pagada",
                  "ivaHabilitado": true
                }
                """.formatted(scenario.clienteCompletoId(), presupuestoId, LocalDate.now());
    }
}
