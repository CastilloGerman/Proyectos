package com.appgestion.api.service;

import com.appgestion.api.domain.entity.ProcessedStripeEvent;
import com.appgestion.api.repository.ProcessedStripeEventRepository;
import com.appgestion.api.service.stripe.StripeSubscriptionFetcher;
import com.appgestion.api.service.stripe.StripeWebhookEventParser;
import com.appgestion.api.service.stripe.StripeWebhookProcessingResult;
import com.appgestion.api.service.stripe.StripeWebhookRetryableException;
import com.appgestion.api.util.LogSanitizer;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.exception.StripeException;
import com.stripe.model.Event;
import com.stripe.model.Invoice;
import com.stripe.model.StripeObject;
import com.stripe.model.Subscription;
import com.stripe.model.checkout.Session;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
public class DefaultStripeWebhookService implements StripeWebhookService {

    private static final Logger log = LoggerFactory.getLogger(DefaultStripeWebhookService.class);

    private static final String METADATA_USUARIO_ID = "usuario_id";
    private static final String METADATA_FACTURA_ID = "factura_id";

    private static final String EVENT_CHECKOUT_SESSION_COMPLETED = "checkout.session.completed";
    private static final String EVENT_CUSTOMER_SUBSCRIPTION_CREATED = "customer.subscription.created";
    private static final String EVENT_CUSTOMER_SUBSCRIPTION_UPDATED = "customer.subscription.updated";
    private static final String EVENT_CUSTOMER_SUBSCRIPTION_DELETED = "customer.subscription.deleted";
    private static final String EVENT_INVOICE_PAID = "invoice.paid";
    private static final String EVENT_INVOICE_PAYMENT_FAILED = "invoice.payment_failed";
    private static final String EVENT_INVOICE_PAYMENT_ACTION_REQUIRED = "invoice.payment_action_required";

    /** Debe coincidir con los casos de {@link #dispatch}. */
    private static final Set<String> HANDLED_EVENT_TYPES = Set.of(
            EVENT_CHECKOUT_SESSION_COMPLETED,
            EVENT_CUSTOMER_SUBSCRIPTION_CREATED,
            EVENT_CUSTOMER_SUBSCRIPTION_UPDATED,
            EVENT_CUSTOMER_SUBSCRIPTION_DELETED,
            EVENT_INVOICE_PAID,
            EVENT_INVOICE_PAYMENT_FAILED,
            EVENT_INVOICE_PAYMENT_ACTION_REQUIRED);

    private static final String STRIPE_SUBSCRIPTION_PAST_DUE = "past_due";

    private final StripeWebhookEventParser webhookEventParser;
    private final StripeSubscriptionFetcher subscriptionFetcher;
    private final SubscriptionService subscriptionService;
    private final ProcessedStripeEventRepository processedEventRepository;
    private final String webhookSecret;

    public DefaultStripeWebhookService(
            StripeWebhookEventParser webhookEventParser,
            StripeSubscriptionFetcher subscriptionFetcher,
            SubscriptionService subscriptionService,
            ProcessedStripeEventRepository processedEventRepository,
            @Value("${stripe.webhook-secret}") String webhookSecret) {
        this.webhookEventParser = webhookEventParser;
        this.subscriptionFetcher = subscriptionFetcher;
        this.subscriptionService = subscriptionService;
        this.processedEventRepository = processedEventRepository;
        this.webhookSecret = webhookSecret;
    }

    @Override
    @Transactional
    public StripeWebhookProcessingResult processWebhook(String payload, String signature) {
        // SEC-28: sin secreto configurado la firma no protege nada (HMAC con clave vacía es falsificable por cualquiera),
        // así que se rechaza en TODOS los perfiles en lugar de aceptar eventos sin verificar.
        if (webhookSecret == null || webhookSecret.isBlank()) {
            log.error("Webhook de Stripe rechazado: stripe.webhook-secret (STRIPE_WEBHOOK_SECRET) no esta configurado");
            return StripeWebhookProcessingResult.badSignature();
        }

        Event event;
        try {
            event = webhookEventParser.parse(payload, signature, webhookSecret);
        } catch (SignatureVerificationException e) {
            return StripeWebhookProcessingResult.badSignature();
        }

        if (processedEventRepository.existsByEventId(event.getId())) {
            return StripeWebhookProcessingResult.ok();
        }

        // SEC-28: se reserva el evento ANTES de procesarlo. El indice unico sobre event_id actua de barrera: con dos
        // entregas concurrentes la segunda espera a la primera y falla con DataIntegrityViolationException (el
        // controlador la traduce a 200), en lugar de procesar el mismo evento dos veces. Si el procesamiento falla,
        // la transaccion entera (reserva incluida) se revierte y Stripe reintenta.
        ProcessedStripeEvent processed = new ProcessedStripeEvent();
        processed.setEventId(event.getId());
        processedEventRepository.save(processed);

        StripeObject dataObject = event.getDataObjectDeserializer().getObject().orElse(null);
        if (dataObject == null) {
            if (event.getType() != null && HANDLED_EVENT_TYPES.contains(event.getType())) {
                log.error("Stripe webhook {} ({}): objeto no deserializable (version de API distinta?); se fuerza reintento",
                        event.getId(), event.getType());
                throw new StripeWebhookRetryableException("data.object no deserializable");
            }
            log.debug("Stripe webhook {} ({}) ignorado: objeto no deserializable", event.getId(), event.getType());
            return StripeWebhookProcessingResult.ok();
        }

        try {
            dispatch(event.getId(), event.getType(), dataObject);
        } catch (StripeWebhookRetryableException e) {
            log.error("Stripe webhook {} ({}): procesamiento incompleto; se fuerza reintento", event.getId(), event.getType());
            throw e;
        }

        return StripeWebhookProcessingResult.ok();
    }

    private void dispatch(String eventId, String type, StripeObject dataObject) {
        switch (type) {
            case EVENT_CHECKOUT_SESSION_COMPLETED -> handleCheckoutSessionCompleted(eventId, (Session) dataObject);
            case EVENT_CUSTOMER_SUBSCRIPTION_CREATED, EVENT_CUSTOMER_SUBSCRIPTION_UPDATED ->
                    handleSubscriptionUpsert((Subscription) dataObject);
            case EVENT_CUSTOMER_SUBSCRIPTION_DELETED -> handleSubscriptionDeleted((Subscription) dataObject);
            case EVENT_INVOICE_PAID -> handleInvoicePaid((Invoice) dataObject);
            case EVENT_INVOICE_PAYMENT_FAILED -> handleInvoicePaymentFailed((Invoice) dataObject);
            case EVENT_INVOICE_PAYMENT_ACTION_REQUIRED -> handleInvoicePaymentActionRequired((Invoice) dataObject);
            default -> log.debug("Stripe webhook ignorado: {}", type);
        }
    }

    private void handleCheckoutSessionCompleted(String eventId, Session session) {
        String usuarioIdStr = session.getMetadata() != null ? session.getMetadata().get(METADATA_USUARIO_ID) : null;
        if (usuarioIdStr == null) {
            String facturaId = session.getMetadata() != null ? session.getMetadata().get(METADATA_FACTURA_ID) : null;
            if (facturaId != null) {
                // Enlace de pago de factura (función desactivada): el cobro entró en la cuenta de la app.
                log.warn("checkout.session.completed de enlace de pago de factura (sin efecto): evento={} sesion={} factura_id={} importe_centimos={}",
                        eventId, session.getId(), LogSanitizer.clean(facturaId), session.getAmountTotal());
            }
            return;
        }

        Long usuarioId;
        try {
            usuarioId = Long.valueOf(usuarioIdStr.trim());
        } catch (NumberFormatException e) {
            // SEC-28: un metadato inesperado no debe provocar un 500 (y reintentos infinitos de Stripe).
            log.warn("checkout.session.completed: metadata usuario_id no numerico; evento ignorado");
            return;
        }
        String customerId = session.getCustomer();
        String subscriptionId = session.getSubscription();

        if (subscriptionId == null || subscriptionId.isBlank()) {
            return;
        }

        Subscription subscription;
        try {
            subscription = subscriptionFetcher.fetch(subscriptionId);
        } catch (StripeException e) {
            log.warn("checkout.session.completed: no se pudo cargar suscripción {}: {}", subscriptionId, e.getMessage());
            throw new StripeWebhookRetryableException("no se pudo cargar la suscripcion", e);
        }

        subscriptionService.syncFromStripeSubscription(subscription, usuarioId, customerId);
    }

    private void handleSubscriptionUpsert(Subscription subscription) {
        subscriptionService.syncFromStripeSubscription(subscription, null, null);
    }

    private void handleSubscriptionDeleted(Subscription subscription) {
        subscriptionService.cancelSubscription(subscription.getId());
    }

    private void handleInvoicePaid(Invoice invoice) {
        subscriptionService.recordInvoicePaid(invoice);
    }

    private void handleInvoicePaymentFailed(Invoice invoice) {
        String subscriptionId = invoice.getSubscription();
        if (subscriptionId == null || subscriptionId.isBlank()) {
            return;
        }
        subscriptionService.updateSubscription(subscriptionId, STRIPE_SUBSCRIPTION_PAST_DUE, null);
    }

    private void handleInvoicePaymentActionRequired(Invoice invoice) {
        String subscriptionId = invoice.getSubscription();
        if (subscriptionId == null || subscriptionId.isBlank()) {
            return;
        }
        subscriptionService.markRequiresPaymentAction(subscriptionId);
    }
}
