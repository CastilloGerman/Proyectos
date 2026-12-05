package com.appgestion.api.integration.presupuesto;

import com.appgestion.api.AppGestionApiApplication;
import com.appgestion.api.constant.PresupuestoEstado;
import com.appgestion.api.repository.ClienteRepository;
import com.appgestion.api.repository.EmpresaRepository;
import com.appgestion.api.repository.OrganizationRepository;
import com.appgestion.api.repository.UsuarioRepository;
import com.fasterxml.jackson.databind.JsonNode;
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

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Presupuesto 1000 + 21 % = 1210 con anticipo de 300 (base 247,93 + IVA 52,07).
 * La factura final ya lleva solo la base remanente (752,07), así que su total
 * es 752,07 + 157,93 = 910,00. Anticipo + final = 1210.
 */
@SpringBootTest(classes = AppGestionApiApplication.class)
@ActiveProfiles("test")
@Transactional
class AnticipoFacturaFinalTotalTest {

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
    void facturaFinal_totalEsBaseMasIva_yAnticipoMasFinalCuadraConPresupuesto() throws Exception {
        long presId = crearPresupuestoConAnticipo();

        JsonNode anticipo = postJson("/presupuestos/{id}/factura-anticipo", presId);
        JsonNode fin = postJson("/presupuestos/{id}/factura-final", presId);

        BigDecimal subtotal = fin.get("subtotal").decimalValue();
        BigDecimal iva = fin.get("iva").decimalValue();
        BigDecimal total = fin.get("total").decimalValue();

        assertThat(total).as("total factura final = base + IVA").isEqualByComparingTo(subtotal.add(iva));
        assertThat(anticipo.get("total").decimalValue().add(total))
                .as("anticipo + final = total presupuesto")
                .isEqualByComparingTo("1210.00");
    }

    @Test
    void resumenAnticipo_importePendienteNoCambiaAlFacturarElAnticipo() throws Exception {
        long presId = crearPresupuestoConAnticipo();
        BigDecimal antes = getJson("/presupuestos/{id}/resumen-anticipo", presId).get("importePendiente").decimalValue();

        postJson("/presupuestos/{id}/factura-anticipo", presId);
        BigDecimal despues = getJson("/presupuestos/{id}/resumen-anticipo", presId).get("importePendiente").decimalValue();

        assertThat(antes).isEqualByComparingTo("910.00");
        assertThat(despues).isEqualByComparingTo(antes);
    }

    private long crearPresupuestoConAnticipo() throws Exception {
        String presJson = mockMvc.perform(post("/presupuestos")
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(PresupuestoIntegrationTestSupport.presupuestoJson(
                                scenario.clienteCompletoId(), PresupuestoEstado.ACEPTADO, 1000.0, 1.0)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        long presId = objectMapper.readTree(presJson).get("id").asLong();
        mockMvc.perform(post("/presupuestos/{id}/anticipo", presId)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"importeAnticipo\": 300, \"fechaAnticipo\": \"%s\"}".formatted(LocalDate.now())))
                .andExpect(status().isOk());
        return presId;
    }

    private JsonNode postJson(String url, long id) throws Exception {
        return objectMapper.readTree(mockMvc.perform(post(url, id)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString());
    }

    private JsonNode getJson(String url, long id) throws Exception {
        return objectMapper.readTree(mockMvc.perform(get(url, id)
                        .with(PresupuestoIntegrationAuth.asUsuarioPresupuestos(userDetailsService)))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString());
    }
}
