package com.appgestion.api.unit.stripe;

import com.appgestion.api.controller.StripeWebhookController;
import com.appgestion.api.repository.ProcessedStripeEventRepository;
import com.appgestion.api.service.DefaultStripeWebhookService;
import com.appgestion.api.service.StripeWebhookService;
import com.appgestion.api.service.SubscriptionService;
import com.appgestion.api.service.stripe.StripeSubscriptionFetcher;
import com.appgestion.api.service.stripe.StripeWebhookEventParser;
import com.appgestion.api.service.stripe.StripeWebhookProcessingResult;
import com.appgestion.api.service.stripe.StripeWebhookRetryableException;
import com.stripe.exception.ApiConnectionException;
import com.stripe.model.Event;
import com.stripe.model.EventDataObjectDeserializer;
import com.stripe.model.StripeObject;
import com.stripe.model.checkout.Session;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;

import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Si el procesamiento de un evento relevante no se completa, el webhook no debe responder 200 ni dejar el evento
 * registrado como procesado: Stripe solo reintenta ante respuestas no-2xx.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class StripeWebhookReintentoTest {

    private static final String SECRET = "whsec_test_secret";

    private final StripeWebhookEventParser webhookEventParser;
    private final StripeSubscriptionFetcher subscriptionFetcher;
    private final SubscriptionService subscriptionService;
    private final ProcessedStripeEventRepository processedEventRepository;
    private final DefaultStripeWebhookService stripeWebhookService;

    StripeWebhookReintentoTest(
            @Mock StripeWebhookEventParser webhookEventParser,
            @Mock StripeSubscriptionFetcher subscriptionFetcher,
            @Mock SubscriptionService subscriptionService,
            @Mock ProcessedStripeEventRepository processedEventRepository) {
        this.webhookEventParser = webhookEventParser;
        this.subscriptionFetcher = subscriptionFetcher;
        this.subscriptionService = subscriptionService;
        this.processedEventRepository = processedEventRepository;
        this.stripeWebhookService = new DefaultStripeWebhookService(
                webhookEventParser, subscriptionFetcher, subscriptionService, processedEventRepository, SECRET);
    }

    @Test
    void checkoutCompleted_siFallaLaCargaDeLaSuscripcion_noSeConfirmaElEvento() throws Exception {
        stubCheckoutConFalloAlCargarSuscripcion();

        assertThatThrownBy(() -> stripeWebhookService.processWebhook("{}", "sig"))
                .isInstanceOf(StripeWebhookRetryableException.class);
        verify(subscriptionService, never()).syncFromStripeSubscription(any(), any(), any());
    }

    @Test
    void invoicePaid_sinObjetoDeserializable_noSeConfirmaElEvento() throws Exception {
        stubEvent("evt_inv_nodata", "invoice.paid", Optional.empty());

        assertThatThrownBy(() -> stripeWebhookService.processWebhook("{}", "sig"))
                .isInstanceOf(StripeWebhookRetryableException.class);
        verify(subscriptionService, never()).recordInvoicePaid(any());
    }

    @Test
    void eventoIgnorado_sinObjetoDeserializable_sigueDevolviendoOk() throws Exception {
        stubEvent("evt_ping_nodata", "charge.refunded", Optional.empty());

        StripeWebhookProcessingResult r = stripeWebhookService.processWebhook("{}", "sig");

        assertThat(r).isEqualTo(StripeWebhookProcessingResult.ok());
    }

    @Test
    void falloRecuperable_revierteLaTransaccionQueReservaElEvento() throws Exception {
        stubCheckoutConFalloAlCargarSuscripcion();
        PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
        TransactionStatus txStatus = mock(TransactionStatus.class);
        when(txManager.getTransaction(any())).thenReturn(txStatus);

        ProxyFactory proxyFactory = new ProxyFactory(stripeWebhookService);
        proxyFactory.addAdvice(new TransactionInterceptor(txManager, new AnnotationTransactionAttributeSource()));
        StripeWebhookService transactional = (StripeWebhookService) proxyFactory.getProxy();

        assertThatThrownBy(() -> transactional.processWebhook("{}", "sig"))
                .isInstanceOf(StripeWebhookRetryableException.class);
        verify(processedEventRepository).save(any());
        verify(txManager).rollback(txStatus);
        verify(txManager, never()).commit(any());
    }

    @Test
    void controlador_falloRecuperable_responde500SinDetalle() throws Exception {
        StripeWebhookService service = mock(StripeWebhookService.class);
        when(service.processWebhook(any(), any()))
                .thenThrow(new StripeWebhookRetryableException("detalle interno"));
        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(new StripeWebhookController(service)).build();

        mockMvc.perform(post("/webhook/stripe")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}")
                        .header("Stripe-Signature", "t=123,v1=abc"))
                .andExpect(status().isInternalServerError())
                .andExpect(content().string(""));
    }

    private void stubCheckoutConFalloAlCargarSuscripcion() throws Exception {
        Session session = mock(Session.class);
        when(session.getMetadata()).thenReturn(Map.of("usuario_id", "7"));
        when(session.getCustomer()).thenReturn("cus_1");
        when(session.getSubscription()).thenReturn("sub_1");
        when(subscriptionFetcher.fetch("sub_1")).thenThrow(new ApiConnectionException("timeout simulado"));
        stubEvent("evt_chk", "checkout.session.completed", Optional.of(session));
    }

    private void stubEvent(String id, String type, Optional<StripeObject> dataObject) throws Exception {
        Event event = mock(Event.class);
        when(event.getId()).thenReturn(id);
        when(event.getType()).thenReturn(type);
        EventDataObjectDeserializer deser = mock(EventDataObjectDeserializer.class);
        when(event.getDataObjectDeserializer()).thenReturn(deser);
        when(deser.getObject()).thenReturn(dataObject);
        when(webhookEventParser.parse(any(), any(), eq(SECRET))).thenReturn(event);
        when(processedEventRepository.existsByEventId(id)).thenReturn(false);
    }
}
