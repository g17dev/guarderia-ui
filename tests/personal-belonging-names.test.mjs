import test from 'node:test';
import assert from 'node:assert/strict';
import { personalBelongingCatalog, getPersonalCategory } from '../src/features/child-handover/personalBelongingCatalog.ts';
import { interpretPersonalBelonging, createPersonalBelonging } from '../src/features/child-handover/personalBelongings.ts';
import { getBelongingIcon } from '../src/features/child-handover/belongingIcons.ts';
import * as lucide from 'lucide-react';
import { commitMovement } from '../src/features/child-handover/operations.ts';
import { getReviewBelongings } from '../src/features/child-handover/reviewBelongings.ts';
import { getReceiptBelongings } from '../src/features/child-handover/receiptBelongings.ts';

for (const [input, name, details, quantity, category, icon] of [
  ['Dinosaurio de juguete verde', 'Juguete', 'Dinosaurio verde', 1, 'toy', 'ToyBrick'],
  ['Juguete de dinosaurio verde', 'Juguete', 'Dinosaurio verde', 1, 'toy', 'ToyBrick'],
  ['Gorra de color azul', 'Gorra', 'Color azul', 1, 'cap', 'HatGlasses'],
  ['Cachucha roja Nike', 'Gorra', 'Roja Nike', 1, 'cap', 'HatGlasses'],
  ['Peluche de oso café', 'Peluche', 'Oso café', 1, 'plush', 'ToyBrick'],
  ['Mochila roja de Frozen', 'Mochila', 'Roja de Frozen', 1, 'backpack', 'Backpack'],
  ['Carrito Hot Wheels azul', 'Carrito', 'Hot Wheels azul', 1, 'toy-car', 'ToyBrick'],
  ['Biberón de 250 ml azul', 'Biberón', '250 ml azul', 1, 'bottle', 'Milk'],
  ['3 pañales talla 5', 'Pañal', 'Talla 5', 3, 'diapers', 'Baby'],
  ['Dinosaurio verde de juguete', 'Juguete', 'Dinosaurio verde', 1, 'toy', 'ToyBrick'],
  ['Peluche azul de dinosaurio', 'Peluche', 'Azul de dinosaurio', 1, 'plush', 'ToyBrick'],
  ['Gorrita azul', 'Gorra', 'Azul', 1, 'cap', 'HatGlasses'],
  ['Mochla roja', 'Mochila', 'Roja', 1, 'backpack', 'Backpack'],
  ['Dos botellas de agua rosas', 'Botella de agua', 'Rosas', 2, 'water', 'GlassWater'],
  ['Suéter azul talla 6', 'Suéter', 'Azul talla 6', 1, 'sweater', 'Shirt'],
  ['Juguete rojo de dinosaurio', 'Juguete', 'Rojo de dinosaurio', 1, 'toy', 'ToyBrick'],
  ['Carro de juguete azul', 'Carrito', 'Azul', 1, 'toy-car', 'ToyBrick'],
]) test(`nombre corto y descripción sin duplicados: ${input}`, () => {
  const result = interpretPersonalBelonging(input);
  assert.equal(result.recognitionStatus, 'recognized');
  assert.deepEqual([result.name, result.details, result.quantity, result.categoryId, result.icon], [name, details, quantity, category, icon]);
  const item = createPersonalBelonging(input, 'item');
  assert.equal(item.custom.originalText, input);
  assert.equal(item.label, name); assert.equal(item.details, details);
  assert.equal(getBelongingIcon(item.kind, item.custom.category), lucide[icon]);
});

test('patrones tipados eliminan solo sus palabras de identidad y conservan material y marcas', () => {
  for (const category of personalBelongingCatalog) for (const pattern of category.patterns) {
    const wordCount = pattern.expression.split(' ').length;
    assert.equal(new Set(pattern.identityWords).size, pattern.identityWords.length);
    assert(pattern.identityWords.every(index => index >= 0 && index < wordCount));
  }
  assert.equal(interpretPersonalBelonging('Dinosaurio azul de plástico con manchas').details, 'Dinosaurio azul de plástico con manchas');
  assert.equal(interpretPersonalBelonging('Juguete iPad azul').details, 'iPad azul');
  assert.equal(interpretPersonalBelonging('Mochila de Nike de Frozen').details, 'Nike de Frozen');
  assert.equal(interpretPersonalBelonging('Peluche de dinosaurio verde').categoryId, 'plush');
  assert.equal(interpretPersonalBelonging('Peluche de dinosaurio verde').details, 'Dinosaurio verde');
});

test('los estados dudosos conservan íntegro el texto y no inventan categorías', () => {
  const original = 'Objeto desconocido con luces';
  const result = interpretPersonalBelonging(original);
  assert.equal(result.recognitionStatus, 'unknown');
  assert.equal(result.name, original); assert.equal(result.details, '');
  assert.equal(createPersonalBelonging(original, 'x').custom.originalText, original);
  for (const text of ['Juguete y peluche', 'Dos juguetes, un carro y un dinosaurio', 'Bolsa de tela de plástico']) assert.equal(interpretPersonalBelonging(text).recognitionStatus, 'ambiguous');
});

test('la categoría histórica toy-dinosaur sigue resolviendo su icono sin mutar registros', () => {
  const stored = { kind: 'custom', label: 'Dinosaurio de juguete', details: 'Verde', custom: { id: 'old', category: 'toy-dinosaur', originalText: 'Dinosaurio verde de juguete' } };
  const before = structuredClone(stored);
  assert.equal(getPersonalCategory(stored.custom.category).name, 'Juguete');
  assert.equal(getBelongingIcon(stored.kind, stored.custom.category), lucide.ToyBrick);
  assert.deepEqual(stored, before);
});

test('nombre, detalles y original independientes llegan al editor, revisión y recibo de hermanos', () => {
  const toy = createPersonalBelonging('Dinosaurio verde de juguete', 'toy');
  const plush = createPersonalBelonging('Peluche de oso café', 'plush');
  const edited = { ...toy, quantity: 2, details: 'Dinosaurio verde con manchas' };
  const state = { children: [{ id: 'one' }, { id: 'two' }], belongings: [], events: [], movements: [], stays: {} };
  const details = { entries: { one: { registration: 'recorded', items: [edited] }, two: { registration: 'recorded', items: [plush] } }, checks: [], commonComment: '', childComments: {} };
  const receipt = { id: 'receipt', action: 'entry', childIds: ['one', 'two'], savedAt: '2026-11-24T10:00:00Z' };
  const saved = commitMovement(state, { action: 'entry', childIds: receipt.childIds, details }, receipt, 'Adulto ficticio');
  assert.deepEqual(getReviewBelongings('one', 'entry', details, state).map(item => [item.label, item.details]), [['Juguete', edited.details]]);
  assert.deepEqual(getReceiptBelongings(saved.movements[0], saved, 'two').map(item => [item.label, item.details]), [['Peluche', 'Oso café']]);
  assert.equal(saved.belongings.find(item => item.childId === 'one').custom.originalText, 'Dinosaurio verde de juguete');
  assert.equal(saved.belongings.find(item => item.childId === 'two').custom.originalText, 'Peluche de oso café');
});
