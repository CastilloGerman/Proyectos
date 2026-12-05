package com.appgestion.api.unit.stripe;

import com.appgestion.api.repository.ProcessedStripeEventRepository;
import com.appgestion.api.service.DefaultStripeWebhookService;
import com.appgestion.api.service.SubscriptionService;
import com.appgestion.api.service.stripe.StripeSubscriptionFetcher;
import com.appgestion.api.service.stripe.StripeWebhookEventParser;
import com.appgestion.api.service.stripe.StripeWebhookProcessingResult;
import com.stripe.model.Event;
import com.stripe.model.EventDataObjectDeserializer;
import com.stripe.model.checkout.Session;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Pagos que llegan por enlaces de pago de factura antiguos: 200 sin efecto y un WARN sin datos personales. */
@ExtendWith({MockitoExtension.class, OutputCaptureExtension.class})
@MockitoSettings(strictness = Strictness.LENIENT)
class StripeWebhookFacturaPaymentLinkTest {

    private static final String SECRET = "whsec_test_secret";

    @Mock StripeWebhookEventParser webhookEventParser;
    @Mock StripeSubscriptionFetcher subscriptionFetcher;
    @Mock SubscriptionService subscriptionService;
    @Mock ProcessedStripeEventRepository processedEventRepository;

    @Test
    void checkoutCompletadoDeFactura_registraWarn_yRespondeOkSinEfecto(CapturedOutput output) throws Exception {
        Session session = mock(Session.class);
        when(session.getId()).thenReturn("cs_test_factura_1");
        when(session.getMetadata()).thenReturn(Map.of("factura_id", "42"));
        when(session.getAmountTotal()).thenReturn(12100L);
        when(session.getCustomerEmail()).thenReturn("cliente.privado@example.com");
        Event event = event("evt_factura_1", session);
        when(webhookEventParser.parse(any(), any(), eq(SECRET))).thenReturn(event);
        when(processedEventRepository.existsByEventId("evt_factura_1")).thenReturn(false);

        StripeWebhookProcessingResult r = service().processWebhook("{}", "sig");

        assertThat(r.signatureInvalid()).isFalse();
        verifyNoInteractions(subscriptionService, subscriptionFetcher);
        assertThat(output.getOut())
                .contains("WARN")
                .contains("evento=evt_factura_1")
                .contains("sesion=cs_test_factura_1")
                .contains("factura_id=42")
                .doesNotContain("cliente.privado@example.com");
    }

    @Test
    void checkoutCompletadoSinMetadata_noRegistraWarnDeFactura(CapturedOutput output) throws Exception {
        Session session = mock(Session.class);
        when(session.getId()).thenReturn("cs_test_otro");
        when(session.getMetadata()).thenReturn(Map.of());
        Event event = event("evt_otro", session);
        when(webhookEventParser.parse(any(), any(), eq(SECRET))).thenReturn(event);
        when(processedEventRepository.existsByEventId("evt_otro")).thenReturn(false);

        StripeWebhookProcessingResult r = service().processWebhook("{}", "sig");

        assertThat(r.signatureInvalid()).isFalse();
        verifyNoInteractions(subscriptionService, subscriptionFetcher);
        assertThat(output.getOut()).doesNotContain("enlace de pago de factura");
    }

    private DefaultStripeWebhookService service() {
        return new DefaultStripeWebhookService(
                webhookEventParser, subscriptionFetcher, subscriptionService, processedEventRepository, SECRET);
    }

    private static Event event(String id, Session session) {
        Event event = mock(Event.class);
        when(event.getId()).thenReturn(id);
        when(event.getType()).thenReturn("checkout.session.completed");
        EventDataObjectDeserializer deser = mock(EventDataObjectDeserializer.class);
        when(event.getDataObjectDeserializer()).thenReturn(deser);
        when(deser.getObject()).thenReturn(Optional.of(session));
        return event;
    }
}
