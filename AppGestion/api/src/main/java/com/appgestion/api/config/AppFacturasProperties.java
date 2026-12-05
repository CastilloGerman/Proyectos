package com.appgestion.api.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Funciones opcionales de facturas.
 * La app no cobra en nombre de los autónomos: el enlace de pago (Stripe Checkout con la cuenta de la app) queda
 * desactivado por defecto; activar solo con {@code APP_FACTURAS_PAYMENT_LINK_ENABLED=true}.
 */
@ConfigurationProperties(prefix = "app.facturas")
public class AppFacturasProperties {

    private boolean paymentLinkEnabled = false;

    public boolean isPaymentLinkEnabled() {
        return paymentLinkEnabled;
    }

    public void setPaymentLinkEnabled(boolean paymentLinkEnabled) {
        this.paymentLinkEnabled = paymentLinkEnabled;
    }
}
