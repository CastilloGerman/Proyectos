package com.appgestion.api.integration.presupuesto;

import com.appgestion.api.AppGestionApiApplication;
import com.appgestion.api.constant.PresupuestoEstado;
import com.appgestion.api.repository.ClienteRepository;
import com.appgestion.api.repository.EmpresaRepository;
import com.appgestion.api.repository.OrganizationRepository;
import com.appgestion.api.repository.UsuarioRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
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
