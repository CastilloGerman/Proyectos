package com.appgestion.api.service;

import org.openpdf.text.Document;
import org.openpdf.text.DocumentException;
import org.openpdf.text.pdf.PdfWriter;

import java.io.OutputStream;

/**
 * Crea el {@link PdfWriter} de los PDFs generados por la aplicación.
 *
 * <p>OpenPDF 3.x emite PDF 2.0 por defecto. Se fija 1.7 para mantener compatibilidad con
 * lectores antiguos. Debe usarse la sobrecarga {@link PdfWriter#setPdfVersion(String)}: en
 * OpenPDF 3.0.7 la variante que recibe un {@code PdfName} no modifica la cabecera del
 * documento (solo escribe {@code /Version} en el catálogo).</p>
 */
public final class PdfWriterFactory {

    /** Versión PDF emitida por todos los documentos de la aplicación. */
    public static final String PDF_VERSION = "1.7";

    private PdfWriterFactory() {
    }

    /**
     * Crea el writer y fija la versión PDF antes de que se abra el documento.
     */
    public static PdfWriter crear(Document document, OutputStream outputStream) throws DocumentException {
        PdfWriter writer = PdfWriter.getInstance(document, outputStream);
        writer.setPdfVersion(PDF_VERSION);
        return writer;
    }
}
