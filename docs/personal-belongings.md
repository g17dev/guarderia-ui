# Intérprete local de pertenencias

El campo «Agregar otro artículo» usa Fuse.js y reglas deterministas; no realiza
peticiones HTTP ni consulta IA. Las cuatro tarjetas frecuentes se mantienen
en `belongings.ts`. El catálogo interno no se presenta como una parrilla de tarjetas.

## Archivos y flujo

1. `personalBelongingCatalog.ts`: ID estable, nombre corto, sinónimos, patrones,
   grupo, icono y regla inicial de devolución. Un patrón reconoce una expresión
   contextual y declara qué palabras identifican la categoría; las demás son detalles.
2. `personalBelongingText.ts`: normalización, variantes plurales, cantidades al
   inicio y conservación de detalles. Los números de talla/modelo no son cantidades.
3. `personalBelongingRecognition.ts`: primero coincidencias completas por palabras;
   gana el nombre compuesto más largo. Se admiten hasta cuatro palabras descriptivas
   entre el sustantivo inicial y su calificativo compuesto («dinosaurio verde de
   juguete»). Los fragmentos no utilizados se conservan en su orden original.
   Si dos categorías específicas son compatibles con la frase, se pide revisión.
   Un índice Fuse se construye una sola vez.
   Fuse recibe ventanas del inicio del nombre, no la descripción completa.
4. `personalBelongings.ts`: contrato reconocido/ambiguo/desconocido y adaptación
   a `EntryBelonging` (`kind: custom`, categoría en `custom.category`).
5. `belongingIcons.ts`: resolución única de iconos Lucide; preserva los iconos de
   los atajos existentes. La misma categoría viaja hasta revisión y recibo.
6. `AdditionalBelongings.tsx`: vista previa, correcciones y tarjetas personalizadas.

## Agregar una categoría

Agrega una fila `article(...)` a `personalBelongingCatalog.ts`, por ejemplo:

```ts
article("new-item", "Nombre visible", ["nombre", "sinónimo específico"], "Package", "other")
```

El tipo `PersonalCategory` se amplía automáticamente. Usa un ID único y estable:
no cambies IDs existentes porque se guardan en las pertenencias de la sesión.
No agregues palabras genéricas («azul», «niño», «juego», «agua») como sinónimos.
Las expresiones compuestas pueden convivir con otras más generales.

El sexto parámetro es `returnable` (predeterminado `true`); utiliza `false` para
suministros consumibles. El formulario no muestra un checkbox de devolución:
aplica la regla interna de la categoría elegida, también después de corregirla.
Un biberón con leche es retornable; leche o fórmula como suministro no lo son.

El séptimo parámetro permite agregar patrones sin crear categorías redundantes:

```ts
// Dentro de la entrada "toy", cuyo nombre es "Juguete":
[{ expression: "dinosaurio de juguete", identityWords: [1, 2] }]
```

Los índices parten de cero. Se retiran «de juguete» y se conserva «dinosaurio».
También funciona con «dinosaurio verde de juguete»: se genera Juguete / Dinosaurio
verde. Para retener toda la expresión descriptiva, usa `identityWords: []`, como
en «dinosaurio de plástico». Los calificativos intercalados conservan su orden.
Peluche se reconoce por sus propios sinónimos y no se convierte en Juguete.
El antiguo ID `toy-dinosaur` solo se conserva como compatibilidad de registros;
las interpretaciones nuevas utilizan `toy` y el icono ToyBrick.

Para un icono nuevo, verifica su exportación en la versión instalada de Lucide,
agrégalo a `PersonalIconName` y al mapa `personalBelongingIcons`. Los tests comprueban
que todos los iconos existen. No hace falta modificar las tarjetas frecuentes.

## Límites y decisiones

- Fuse recupera candidatos con umbral `.30`. Solo se aceptan palabras de al menos
  cinco letras con una inserción, eliminación, sustitución o transposición
  adyacente, cambiando como máximo una palabra del nombre. Dos categorías con
  scores separados por menos de `.06` se consideran ambiguas. No son porcentajes
  de confianza y no se muestran como tales.
- Las listas de objetos y alternativas se avisan; requieren agregarse por separado
  o elegir explícitamente «Agregar como personalizado». Se conserva la frase completa.
- Los objetos desconocidos conservan su texto y se pueden agregar y corregir.
- Las descripciones reconocidas empiezan en mayúscula sin alterar marcas con
  mayúsculas internas, como iPad. Los detalles introducidos manualmente se respetan.
- La experiencia principal muestra frase, vista previa y acciones del artículo.
  «Editar detalles» permite corregir nombre, detalles, cantidad y categoría;
  «Ocultar edición» conserva esas correcciones. Editar la frase inicia una nueva
  interpretación y restablece las correcciones anteriores de esa frase.
- Las menciones de medicamentos usan una lista local conservadora y requieren
  manejo especial. No crean registros clínicos ni pertenencias ordinarias. Esta
  lista no sustituye la revisión del personal ni un procedimiento de medicamentos.
- No se interpreta cualquier oración libre: se espera una descripción del objeto
  que comience por su nombre, opcionalmente precedido por una cantidad o artículo.
- Los números inválidos no se limitan silenciosamente: la UI solicita corregirlos
  al intervalo 1–99. Cantidades, detalles y categoría permanecen corregibles.

## Verificación

`npm test` comprueba sinónimos, acentos, plurales, cantidades, ambigüedad, medicamentos,
iconos, edición y conservación por menor hasta revisión/recibo. Ejecuta también
`npm run build` y `npm run lint`. Revisa en `/access` una entrada con varios menores;
agrega, corrige, deselecciona, vuelve a seleccionar y elimina sus artículos.
