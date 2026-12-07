use criipto_signatures_rs::{
    operations::CriiptoSignatureClientMethodsBlocking,
    types::{AddSignatoryInput, CancelSignatureOrderInput, CreateSignatureOrderInput},
};

mod common;

#[test]
fn test_create_signature_order_add_signatory() {
    let client = common::make_client();

    let signature_order = client
        .createSignatureOrder(CreateSignatureOrderInput {
            title: Some("Test Signature Order".to_string()),
            expiresInDays: Some(1),
            documents: vec![common::make_document_input()],
            ..Default::default()
        })
        .unwrap();

    let data = signature_order.data.unwrap();
    let signature_order_id = data.createSignatureOrder.signatureOrder.id;
    assert!(signature_order_id.len() > 0);
    assert!(data.createSignatureOrder.signatureOrder.traceId.len() > 0);

    let signatory = client
        .addSignatory(AddSignatoryInput {
            signatureOrderId: signature_order_id.clone(),
            cooldownExpiresAt: None,
            documents: None,
            evidenceProviders: None,
            evidenceValidation: None,
            reference: None,
            role: None,
            signatoryRole: None,
            signatureAppearance: None,
            signingAs: None,
            signingSequence: None,
            ui: None,
        })
        .unwrap();

    let data = signatory.data.unwrap();
    assert!(data.addSignatory.signatory.id.len() > 0);

    client.cancelSignatureOrder(CancelSignatureOrderInput { signatureOrderId: signature_order_id }).unwrap();
}

#[test]
fn test_create_signature_order_with_custom_endpoint() {
    let client = common::make_client_with_custom_endpoint();

    let signature_order = client
        .createSignatureOrder(CreateSignatureOrderInput {
            title: Some("Test Signature Order (custom endpoint)".to_string()),
            expiresInDays: Some(1),
            documents: vec![common::make_document_input()],
            ..Default::default()
        })
        .unwrap();

    let data = signature_order.data.unwrap();
    assert!(data.createSignatureOrder.signatureOrder.id.len() > 0);
    assert!(data.createSignatureOrder.signatureOrder.traceId.len() > 0);

    client.cancelSignatureOrder(CancelSignatureOrderInput { signatureOrderId: data.createSignatureOrder.signatureOrder.id }).unwrap();
}
