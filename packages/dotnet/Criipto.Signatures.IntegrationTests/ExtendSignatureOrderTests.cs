using Criipto.Signatures.Models;
using Xunit;

namespace Criipto.Signatures.IntegrationTests;

public class ExtendSignatureOrderTests
{
    [Fact]
    public async Task MutationReturnsSignatureOrder()
    {
        using var client = new CriiptoSignaturesClient(Dsl.CLIENT_ID, Dsl.CLIENT_SECRET, "test");
        // Arrange
        var signatureOrder = await client.CreateSignatureOrder(
            new CreateSignatureOrderInput()
            {
                title = "Title",
                expiresInDays = 1,
                documents =
                [
                    new DocumentInput
                    {
                        pdf = new PadesDocumentInput { title = "TEST", blob = Dsl.Sample },
                    },
                ],
            }
        );
        await using var signatureOrderCleanup = new CancelOnDispose(client, signatureOrder);

        // Act
        var actual = await client.ExtendSignatureOrder(
            signatureOrder,
            new ExtendSignatureOrderInput { additionalExpirationInDays = 7 }
        );

        // Assert
        Assert.NotNull(actual?.id);
        Assert.Equal(
            DateTimeOffset.Parse(actual!.expiresAt),
            DateTimeOffset.Parse(signatureOrder.expiresAt).AddDays(7)
        );
    }
}
