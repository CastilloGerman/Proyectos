package com.appgestion.api.service;

import com.appgestion.api.config.AppFacturasProperties;
import com.appgestion.api.domain.entity.Factura;
import com.appgestion.api.dto.response.FacturaResponse;
import com.appgestion.api.repository.FacturaCobroRepository;
import com.appgestion.api.repository.FacturaRepository;
import com.stripe.exception.StripeException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

@Service
public class FacturaPaymentLinkService {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(FacturaPaymentLinkService.class);

    private final FacturaRepository facturaRepository;
    private final FacturaCobroRepository facturaCobroRepository;
    private final StripeService stripeService;
    private final FacturaResponseMapper facturaResponseMapper;
    private final AppFacturasProperties appFacturasProperties;

    public FacturaPaymentLinkService(FacturaRepository facturaRepository,
                                     FacturaCobroRepository facturaCobroRepository,
                                     StripeService stripeService,
                                     FacturaResponseMapper facturaResponseMapper,
                                     AppFacturasProperties appFacturasProperties) {
        this.facturaRepository = facturaRepository;
        this.facturaCobroRepository = facturaCobroRepository;
        this.stripeService = stripeService;
        this.facturaResponseMapper = facturaResponseMapper;
        this.appFacturasProperties = appFacturasProperties;
    }

    @Transactional
    public FacturaResponse generarPaymentLink(Long facturaId, Long usuarioId) {
        if (!appFacturasProperties.isPaymentLinkEnabled()) {
            throw new ResponseStatusException(HttpStatus.GONE, "El enlace de pago de facturas no está disponible.");
        }
        Factura factura = facturaRepository.findByIdAndUsuarioId(facturaId, usuarioId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Factura no encontrada"));
        if (Boolean.TRUE.equals(factura.getAnulada())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No se puede generar enlace de pago para una factura anulada");
        }
        if (factura.getPaymentLinkUrl() != null && !factura.getPaymentLinkUrl().isBlank()) {
            return facturaResponseMapper.toResponse(factura,
                    facturaCobroRepository.findByFacturaIdOrderByFechaDescCreatedAtDesc(factura.getId()));
        }
        double total = Optional.ofNullable(factura.getTotal()).orElse(0.0);
        long cents = Math.round(total * 100);
        if (cents < 50) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Importe de factura demasiado bajo para Payment Link");
        }
        try {
            PaymentLinkResult pl = stripeService.createFacturaCheckoutUrl(
                    factura.getNumeroFactura(), cents, factura.getId().toString());
            factura.setPaymentLinkId(pl.id());
            factura.setPaymentLinkUrl(pl.url());
            facturaRepository.save(factura);
        } catch (StripeException e) {
            // El mensaje de Stripe puede revelar detalles de configuración (p. ej. fragmentos de la clave): solo al log.
            log.warn("Stripe payment link: facturaId={} type={} code={}", facturaId, e.getClass().getSimpleName(), e.getCode());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "No se pudo generar el enlace de pago. Inténtalo más tarde.");
        }
        return facturaResponseMapper.toResponse(factura,
                facturaCobroRepository.findByFacturaIdOrderByFechaDescCreatedAtDesc(factura.getId()));
    }
}
