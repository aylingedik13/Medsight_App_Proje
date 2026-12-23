import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import * as p from '../src/platform.ts';
import * as m from '../src/modules.ts';

test('00 ortam', () => assert.throws(() => p.checkEnv({})));
test('01 i18n ve yerleşim', () => { assert.equal(p.t('de', 'save'), 'Save'); assert.equal(p.layout(390), 'bottom-nav'); });
test('02 hesap', () => { const s = new Set<string>(); assert.ok(p.claimUsername(s, 'Ayse')); assert.ok(!p.claimUsername(s, 'ayse')); assert.ok(!p.deletionDue(0, 1)); });
test('03 mahremiyet ve kota', () => { assert.ok(!p.canPublish('PROTOKOL 123')); assert.ok(!p.canPublish('ok', 'failed')); const q = p.quota(1); assert.ok(q('a')); assert.ok(!q('a')); const l = p.auditLog(); l.add('a', 'x'); l.all().pop(); assert.equal(l.all().length, 1); });
test('04 kasa', () => { const k = randomBytes(32); const b = p.seal(k, 'gizli not'); assert.equal(p.open(k, b), 'gizli not'); assert.throws(() => p.open(randomBytes(32), b)); });
test('05 Sigi', () => { assert.equal(m.sigiGate('Göğüs ağrım var', []).type, 'emergency'); assert.equal(m.sigiGate('kalp', []).type, 'no-source'); });
test('06-07 3D ve özet', () => { assert.equal(m.sceneFor('Kalp'), 'heart.glb'); assert.equal(m.summarize(['a\n! spot'])[0].page, 1); assert.ok(!m.accept3d(0.9, 1)); });
test('08-10 akış, vaka, devir', () => { assert.equal(m.post('TC kimlik'), null); assert.ok(!m.validCase({ a: ['a'] }, 'a')); assert.deepEqual(m.handover([{ task: 'kontrol', done: false }]), ['kontrol']); });
test('11 radar', () => { const n = { url: 'u', title: 't' }; assert.equal(m.radar([n, n], new Set(), 0).length, 1); });
test('12-13 pazar ve yayın', () => { assert.ok(!m.listingAllowed('Korsan kitap')); assert.ok(!m.storeAllowed('https://shop.com.evil.io', ['shop.com'])); assert.ok(!m.releaseReady({ criticalBugs: 0, legalApproved: false, restoreTested: true })); });
