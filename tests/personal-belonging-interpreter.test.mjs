import test from 'node:test';
import assert from 'node:assert/strict';
import * as lucide from 'lucide-react';
import { personalBelongingCatalog } from '../src/features/child-handover/personalBelongingCatalog.ts';
import { personalBelongingIcons, getBelongingIcon } from '../src/features/child-handover/belongingIcons.ts';
import { interpretPersonalBelonging, createPersonalBelonging } from '../src/features/child-handover/personalBelongings.ts';
import { normalizePersonalText } from '../src/features/child-handover/personalBelongingText.ts';
import { belongingCatalog, validateEntry, outstandingBelongings } from '../src/features/child-handover/belongings.ts';
import { commitMovement } from '../src/features/child-handover/operations.ts';
import { getReviewBelongings } from '../src/features/child-handover/reviewBelongings.ts';
import { getReceiptBelongings } from '../src/features/child-handover/receiptBelongings.ts';

test('catálogo con IDs únicos, iconos reales y atajos originales intactos', () => {
  assert.equal(new Set(personalBelongingCatalog.map(item => item.id)).size, personalBelongingCatalog.length);
  for (const item of personalBelongingCatalog) {
    assert.ok(lucide[item.icon], item.icon);
    assert.equal(getBelongingIcon('custom', item.id), personalBelongingIcons[item.icon]);
    assert.equal(typeof item.returnable, 'boolean');
  }
  assert.deepEqual(belongingCatalog.slice(0, 4).map(item => item.label), ['Mochila', 'Botella de agua', 'Tupper', 'Juguete']);
  assert.equal(getBelongingIcon('water'), lucide.BottleWine);
  assert.equal(getBelongingIcon('toy'), lucide.Gamepad2);
});

for (const category of personalBelongingCatalog.filter(item => item.id !== 'generic')) {
  test(`reconoce el nombre y todos los sinónimos de ${category.name}`, () => {
    for (const alias of new Set([category.name, ...category.aliases])) {
      for (const value of [alias, alias.toUpperCase(), normalizePersonalText(alias)]) {
        const input = `  ${value} azul  `;
        const result = interpretPersonalBelonging(input);
        assert.equal(result.recognitionStatus, 'recognized', input);
        assert.equal(result.categoryId, category.id, input);
        assert.equal(result.name, category.name, input);
        assert.equal(result.details, 'Azul', input);
        assert.equal(result.quantity, 1, input);
        assert.equal(result.originalText, input);
      }
    }
  });
}

for (const [input, category, details, quantity] of [
  ['Gorra de color azul', 'cap', 'color azul', 1],
  ['Juguete de dinosaurio', 'toy', 'dinosaurio', 1],
  ['2 biberones con leche', 'bottle', 'con leche', 2],
  ['Tres pañales talla 5', 'diapers', 'talla 5', 3],
  ['Mochila roja con su nombre', 'backpack', 'roja con su nombre', 1],
  ['Lonchera de Peppa Pig rosa', 'lunchbox', 'Peppa Pig rosa', 1],
  ['Cachucha azul', 'cap', 'azul', 1],
  ['Mochla verde', 'backpack', 'verde', 1],
  ['Mochlia verde', 'backpack', 'verde', 1],
  ['Biberonn azul', 'bottle', 'azul', 1],
  ['Cobijita rosa con flores', 'blanket', 'rosa con flores', 1],
  ['Peluche de dinosaurio', 'plush', 'dinosaurio', 1],
  ['Dinosaurio de juguete', 'toy', 'Dinosaurio', 1],
  ['Dos gorras rojas', 'cap', 'rojas', 2],
  ['Una botella térmica de 500 ml', 'thermos', '500 ml', 1],
  ['Tres botellas térmicas rojas', 'thermos', 'rojas', 3],
  ['Cuatro toallitas húmedas', 'wipes', '', 4],
  ['Cinco lápices de colores', 'colored-pencils', '', 5],
  ['1 cuaderno modelo 2026', 'notebook', 'modelo 2026', 1],
  ['Tupper 500 ml', 'container', '500 ml', 1],
  ['Zapatos talla 22', 'shoes', 'talla 22', 1],
  ['Bolsa de tela azul', 'cloth-bag', 'azul', 1],
  ['Crema para rozaduras de marca ABC', 'rash-cream', 'marca ABC', 1],
  ['Muñeco de peluche suave', 'plush', 'suave', 1],
  ['Manta de apego de Peppa', 'comfort-blanket', 'Peppa', 1],
  ['Sudadera ligera rosa', 'sweater', 'rosa', 1],
  ['Lentes de sol azules', 'sunglasses', 'azules', 1],
  ['Bolsita misteriosa azul', 'bag', 'misteriosa azul', 1],
  ['2 pañales', 'diapers', '', 2],
]) test(`interpreta frase: ${input}`, () => {
  const result = interpretPersonalBelonging(input);
  assert.equal(result.recognitionStatus, 'recognized');
  const formattedDetails = details ? details[0].toLocaleUpperCase('es-MX') + details.slice(1) : '';
  assert.deepEqual([result.categoryId, result.details, result.quantity], [category, formattedDetails, quantity]);
});

for (const input of ['agua', 'azul', 'niño', 'pequeño', 'juego', 'Gorrazo azul', 'Mochilazo', 'Termómetro digital', 'Dinosaurio', 'Azul gorra', 'Control remoto negro']) {
  test(`no fuerza una categoría para ${input}`, () => {
    const result = interpretPersonalBelonging(input);
    assert.equal(result.recognitionStatus, 'unknown');
    assert.equal(result.categoryId, 'generic');
    assert.equal(createPersonalBelonging(input, 'custom-id').label, input);
  });
}
for (const input of ['Dos juguetes, un carro y un dinosaurio', 'Mochila y gorra', 'Libro, cuaderno', 'Bolsa o caja', 'Mochila con una botella de agua', 'Muñecx azul']) {
  test(`requiere revisión explícita: ${input}`, () => {
    const result = interpretPersonalBelonging(input);
    assert.equal(result.recognitionStatus, 'ambiguous');
    assert.equal(result.categoryId, 'generic');
    assert.ok(result.message);
    assert.equal(createPersonalBelonging(input, 'custom-id').custom.originalText, input);
  });
}
test('no confunde listas de colores o personajes con objetos separados', () => {
  for (const input of ['Mochila roja y azul', 'Lonchera de Peppa y George', 'Gorra azul, con flores']) {
    assert.equal(interpretPersonalBelonging(input).recognitionStatus, 'recognized');
  }
});

for (const [input, name, category, details, quantity, icon] of [
  ['Juguete de dinosaurio', 'Juguete', 'toy', 'dinosaurio', 1, 'ToyBrick'],
  ['Dinosaurio verde de juguete', 'Juguete', 'toy', 'Dinosaurio verde', 1, 'ToyBrick'],
  ['Gorra de color azul', 'Gorra', 'cap', 'color azul', 1, 'HatGlasses'],
  ['Cachucha azul', 'Gorra', 'cap', 'azul', 1, 'HatGlasses'],
  ['Mochila roja con llavero', 'Mochila', 'backpack', 'roja con llavero', 1, 'Backpack'],
  ['Peluche de dinosaurio', 'Peluche', 'plush', 'dinosaurio', 1, 'ToyBrick'],
  ['2 biberones con leche', 'Biberón', 'bottle', 'con leche', 2, 'Milk'],
  ['Lonchera de Peppa Pig', 'Lonchera', 'lunchbox', 'Peppa Pig', 1, 'Utensils'],
]) test(`nombre, detalles, cantidad e icono de la frase solicitada: ${input}`, () => {
  const result = interpretPersonalBelonging(input);
  assert.equal(result.recognitionStatus, 'recognized');
  const formattedDetails = details ? details[0].toLocaleUpperCase('es-MX') + details.slice(1) : '';
  assert.deepEqual([result.name, result.categoryId, result.details, result.quantity, result.icon], [name, category, formattedDetails, quantity, icon]);
  const item = createPersonalBelonging(input, 'original');
  assert.equal(item.custom.originalText, input);
  assert.equal(getBelongingIcon(item.kind, item.custom.category), lucide[icon]);
});

test('extrae descripciones intercaladas conservando su orden y evitando nombres de otros artículos', () => {
  for (const [input, category, details] of [
    ['Dos dinosaurios verdes de juguete con manchas', 'toy', 'Dinosaurios verdes con manchas'],
    ['Bolsa azul de tela con flores', 'cloth-bag', 'azul con flores'],
    ['Vaso rosa entrenador con su nombre', 'training-cup', 'rosa con su nombre'],
    ['Dinosaurio de juguete verde', 'toy', 'Dinosaurio verde'],
    ['Peluche de dinosaurio verde de juguete', 'plush', 'dinosaurio verde de juguete'],
  ]) {
    const result = interpretPersonalBelonging(input);
    assert.equal(result.recognitionStatus, 'recognized', input);
    const formattedDetails = details ? details[0].toLocaleUpperCase('es-MX') + details.slice(1) : '';
    assert.deepEqual([result.categoryId, result.details], [category, formattedDetails], input);
    assert.equal(result.originalText, input);
  }
  assert.equal(interpretPersonalBelonging('Dinosaurio con libro de juguete').recognitionStatus, 'unknown');
});

test('no escoge arbitrariamente entre categorías compuestas incompatibles', () => {
  for (const input of ['Bolsa de plástico de tela', 'Bolsa azul de tela de plástico', 'Mochila y gorra']) {
    const result = interpretPersonalBelonging(input);
    assert.equal(result.recognitionStatus, 'ambiguous', input);
    assert.equal(result.categoryId, 'generic');
    assert.ok(result.message);
  }
  const unknown = interpretPersonalBelonging('Objeto de recuerdo verde');
  assert.equal(unknown.message, 'No reconocimos el tipo de artículo. Puedes corregirlo o agregarlo tal como lo escribiste');
  validateEntry(createPersonalBelonging(unknown.originalText, 'unknown'));
});

test('las correcciones explícitas preservan original y reglas internas de devolución', () => {
  const input = 'Dinosaurio verde de juguete';
  const item = createPersonalBelonging(input, 'edited', { label: 'Dinosaurio de Mateo', details: 'Verde con manchas', quantity: 2, category: 'toy-dinosaur' });
  assert.deepEqual([item.label, item.details, item.quantity, item.custom.category, item.custom.originalText], ['Dinosaurio de Mateo', 'Verde con manchas', 2, 'toy', input]);
  assert.equal(item.returnable, true);
  assert.equal(createPersonalBelonging('Leche', 'supply').returnable, false);
  assert.equal(createPersonalBelonging('2 biberones con leche', 'bottle').returnable, true);
});
test('suministros y sus contenedores conservan reglas distintas y ajustables', () => {
  for (const input of ['Leche', 'Fórmula', 'Caja de leche', 'Comida', 'Toallitas húmedas']) assert.equal(createPersonalBelonging(input, 's').returnable, false);
  for (const input of ['Biberón con leche', 'Contenedor de leche', 'Recipiente de fórmula']) assert.equal(createPersonalBelonging(input, 'c').returnable, true);
  const result = createPersonalBelonging('Leche', 'milk', { label: 'Leche', details: 'Envase retornable', category: 'milk-supply', returnable: true, quantity: 2 });
  assert.equal(result.returnable, true);
  assert.equal(result.quantity, 2);
});
test('medicamentos requieren manejo especial incluso dentro de descripciones o correcciones', () => {
  for (const input of ['Jarabe para la tos', 'Paracetamol', 'Bolsa con medicamentos', 'Tratamiento', 'Crema medicada']) {
    assert.equal(interpretPersonalBelonging(input).handling, 'medication');
    assert.throws(() => createPersonalBelonging(input, 'm'), /manejo especial/);
    assert.throws(() => createPersonalBelonging(input, 'm', { label: 'Caja', details: '' }), /manejo especial/);
  }
  assert.throws(() => createPersonalBelonging('Caja', 'm', { label: 'Pastillas', details: '' }), /manejo especial/);
});
test('no inventa prohibiciones para objetos valiosos o electrónicos desconocidos', () => {
  const item = createPersonalBelonging('Tablet modelo 2026', 'electronic');
  assert.equal(item.label, 'Tablet modelo 2026'); assert.equal(item.quantity, 1); validateEntry(item);
});
test('cantidades inválidas no se corrigen silenciosamente ni se confunden con talla', () => {
  for (const text of ['0 pañales', '100 pañales', '-2 pañales', '2.5 pañales']) assert.throws(() => validateEntry(createPersonalBelonging(text, 'n')), /cantidad/);
  assert.equal(interpretPersonalBelonging('Talla 5').quantity, 1);
});
test('la edición posterior conserva identificación, categoría y texto original de hermanos', () => {
  const original = 'Tres pañales talla 5';
  const diaper = createPersonalBelonging(original, 'diaper');
  const cap = createPersonalBelonging('Cachucha azul', 'cap');
  const edited = { ...diaper, quantity: 4, details: 'Talla 5 · marca ABC' };
  const state = { children: [{ id: 'one' }, { id: 'two' }], belongings: [], events: [], movements: [], stays: {} };
  const details = { entries: { one: { registration: 'recorded', items: [edited] }, two: { registration: 'recorded', items: [cap] } }, checks: [], commonComment: '', childComments: {} };
  const receipt = { id: 'receipt', action: 'entry', childIds: ['one', 'two'], savedAt: '2026-11-24T10:00:00Z' };
  const saved = commitMovement(state, { action: 'entry', childIds: receipt.childIds, details }, receipt, 'Adulto ficticio');
  assert.equal(outstandingBelongings(saved.belongings, [], 'one')[0].custom.originalText, original);
  assert.equal(outstandingBelongings(saved.belongings, [], 'two')[0].custom.category, 'cap');
  assert.deepEqual(getReviewBelongings('one', 'entry', details, state).map(item => [item.category, item.quantity, item.details]), [['diapers', 4, edited.details]]);
  assert.equal(getReceiptBelongings(saved.movements[0], saved, 'two')[0].category, 'cap');
  assert.equal(state.belongings.length, 0);
});
