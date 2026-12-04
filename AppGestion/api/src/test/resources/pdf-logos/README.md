# Fixtures de logo para P0.1

Imágenes pequeñas usadas por `PdfLogoVariantesTest` para cubrir los formatos que acepta
`LogoImageValidator` y su incrustación real en PDFs con OpenPDF.

| Fichero | Origen | Notas |
|---|---|---|
| `png-alpha.png` | Generado para este test | PNG RGBA con transparencia |
| `png-interlaced.png` | Generado para este test | PNG Adam7 entrelazado, 4×4 |
| `jpeg-progressive.jpg` | Generado para este test | JPEG progresivo (SOF2) |
| `gif.gif` | Generado para este test | GIF |
| `png-limit-4000x2000.png` | Generado para este test | 8.000.000 píxeles, justo en el límite |
| `png-truncated.png` | Generado para este test | Cabecera PNG válida y cuerpo truncado |
| `jpeg-cmyk.jpg` | [TwelveMonkeys](https://github.com/haraldk/TwelveMonkeys/blob/master/imageio/imageio-jpeg/src/test/resources/jpeg/cmyk-sample.jpg) | JPEG CMYK de 160×227; licencia BSD-3-Clause del proyecto TwelveMonkeys |

Los ficheros generados son deterministas y no contienen datos personales.
