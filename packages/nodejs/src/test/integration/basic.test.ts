import test from 'ava';
import fs from 'fs';

import CriiptoSignatures from '../../';
import { DocumentStorageMode } from '../../application-viewer-types';

const sample = fs.readFileSync(__dirname + '/sample.pdf');
const sampleForm = fs.readFileSync(__dirname + '/sample-form.pdf');

const documentFixture = {
  pdf: {
    title: 'Node.js Sample',
    blob: sample, // Buffer
    storageMode: <DocumentStorageMode>'Temporary',
  },
};

const CUSTOM_ENDPOINT = 'https://signatures.idura.app/v1/graphql';

function arrange() {
  const client = new CriiptoSignatures(
    process.env.CRIIPTO_SIGNATURES_CLIENT_ID!,
    process.env.CRIIPTO_SIGNATURES_CLIENT_SECRET!,
  );
  client.client.setHeader('Criipto-Sdk', 'test');

  return { client };
}

function arrangeWithCustomEndpoint() {
  const client = new CriiptoSignatures(
    process.env.CRIIPTO_SIGNATURES_CLIENT_ID!,
    process.env.CRIIPTO_SIGNATURES_CLIENT_SECRET!,
    { endpoint: CUSTOM_ENDPOINT },
  );
  client.client.setHeader('Criipto-Sdk', 'test');

  return { client };
}

test('client credentials', t => {
  t.truthy(process.env.CRIIPTO_SIGNATURES_CLIENT_ID);
  t.truthy(process.env.CRIIPTO_SIGNATURES_CLIENT_SECRET);
});

test('can create signature order with signatory', async t => {
  // ARRANGE
  const { client } = arrange();

  // ACT
  const signatureOrder = await client.createSignatureOrder({
    title: 'Node.js sample',
    expiresInDays: 1,
    documents: [documentFixture],
  });
  t.teardown(() => client.cancelSignatureOrder(signatureOrder.id));

  t.truthy(signatureOrder);
  t.truthy(signatureOrder.id);
  t.truthy(signatureOrder.traceId);

  const signatory = await client.addSignatory(signatureOrder!.id);
  t.truthy(signatory);
  t.truthy(signatory.id);

  const fetched = await client.querySignatureOrder(signatureOrder!.id, true);
  t.truthy(fetched);
  t.truthy(fetched!.id);
  t.truthy('documents' in fetched! ? fetched!.documents[0].blob! : (null as any));
  t.truthy('documents' in fetched! ? Buffer.isBuffer(fetched!.documents[0].blob!) : (null as any));
});

test('can create signature order with form enabled', async t => {
  // ARRANGE
  const { client } = arrange();

  // ACT
  const signatureOrder = await client.createSignatureOrder({
    title: 'Node.js form sample',
    expiresInDays: 1,
    documents: [
      {
        pdf: {
          title: 'Node.js Sample',
          blob: sampleForm, // Buffer
          storageMode: 'Temporary',
          form: {
            enabled: true,
          },
        },
      },
    ],
  });
  t.teardown(() => client.cancelSignatureOrder(signatureOrder.id));

  t.truthy(signatureOrder);
  t.truthy(signatureOrder.id);

  const fetched = await client.querySignatureOrder(signatureOrder!.id, true);
  t.truthy(fetched);
  t.truthy(fetched!.id);

  if (!fetched) return t.fail('expected fetched');
  if (!('documents' in fetched)) return t.fail('expected documents');
  if (!fetched.documents[0]) return t.fail('expected non-empty documents');
  if (fetched.documents[0].__typename !== 'PdfDocument') return t.fail('expected PdfDocument');

  t.truthy(fetched.documents[0].form?.enabled);
});

test('can query signatory.signatureOrder.signatories (regression test)', async t => {
  // ARRANGE
  const { client } = arrange();
  const signatureOrder = await client.createSignatureOrder({
    title: 'Node.js sample',
    expiresInDays: 1,
    documents: [documentFixture],
  });
  t.teardown(() => client.cancelSignatureOrder(signatureOrder.id));
  const { id: signatoryId } = await client.addSignatory(signatureOrder!.id);

  // ACT
  const signatory = await client.querySignatory(signatoryId);

  // ASSERT
  t.truthy(signatory?.signatureOrder.signatories);
});

test('can create batch signatory', async t => {
  // ARRANGE
  const { client } = arrange();
  const signatureOrderA = await client.createSignatureOrder({
    title: 'Node.js BatchSignatory A sample',
    expiresInDays: 1,
    documents: [documentFixture],
  });
  t.teardown(() => client.cancelSignatureOrder(signatureOrderA.id));
  const { id: signatoryIdA } = await client.addSignatory(signatureOrderA!.id);

  const signatureOrderB = await client.createSignatureOrder({
    title: 'Node.js BatchSignatory B sample',
    expiresInDays: 1,
    documents: [documentFixture],
  });
  t.teardown(() => client.cancelSignatureOrder(signatureOrderB.id));
  const { id: signatoryIdB } = await client.addSignatory(signatureOrderB!.id);

  let batchSignatoryItems = [
    { signatoryId: signatoryIdA, signatureOrderId: signatureOrderA!.id },
    { signatoryId: signatoryIdB, signatureOrderId: signatureOrderB!.id },
  ];

  // ACT
  const batchSignatory = await client.createBatchSignatory({
    items: batchSignatoryItems,
  });

  // ASSERT
  const actualItems = batchSignatory?.items
    .map(i => {
      return { signatoryId: i.signatory.id, signatureOrderId: i.signatureOrder.id };
    })
    .sort();

  const expectedItems = [...batchSignatoryItems].sort();

  t.truthy(actualItems.length === expectedItems.length);
  t.truthy(
    actualItems.every(
      (elem, idx) =>
        elem.signatoryId === expectedItems[idx].signatoryId &&
        elem.signatureOrderId === expectedItems[idx].signatureOrderId,
    ),
  );
});

test('can create signature order against a custom endpoint', async t => {
  // ARRANGE
  const { client } = arrangeWithCustomEndpoint();

  // ACT
  const signatureOrder = await client.createSignatureOrder({
    title: 'Node.js sample (custom endpoint)',
    expiresInDays: 1,
    documents: [documentFixture],
  });
  t.teardown(() => client.cancelSignatureOrder(signatureOrder.id));

  // ASSERT
  t.truthy(signatureOrder);
  t.truthy(signatureOrder.id);
});

test('can change signature order with new maxSignatories', async t => {
  // ARRANGE
  const { client } = arrange();
  const signatureOrder = await client.createSignatureOrder({
    title: 'Node.js sample',
    expiresInDays: 1,
    documents: [documentFixture],
    maxSignatories: 10,
  });
  t.teardown(() => client.cancelSignatureOrder(signatureOrder.id));

  const newMaxSignatories = 20;

  // ACT
  const changedSignatureOrder = await client.changeSignatureOrder({
    signatureOrderId: signatureOrder.id,
    maxSignatories: newMaxSignatories,
  });

  // ASSERT
  t.truthy(newMaxSignatories === changedSignatureOrder.maxSignatories);
});
