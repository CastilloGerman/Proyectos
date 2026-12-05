package com.appgestion.api.service.stripe;

/**
 * Un evento relevante no se pudo procesar por completo: revierte la transaccion (incluida la reserva del evento) y
 * el controlador responde 5xx para que Stripe lo reintente.
 */
public class StripeWebhookRetryableException extends RuntimeException {

    public StripeWebhookRetryableException(String message) {
        super(message);
    }

    public StripeWebhookRetryableException(String message, Throwable cause) {
        super(message, cause);
    }
}
