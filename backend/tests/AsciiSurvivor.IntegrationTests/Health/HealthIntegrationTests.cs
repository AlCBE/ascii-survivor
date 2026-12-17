using System.Net;
using Microsoft.AspNetCore.Mvc.Testing;

namespace AsciiSurvivor.IntegrationTests.Health;

public sealed class HealthIntegrationTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;

    public HealthIntegrationTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task GetHealth_PipelineCompleto_Retorna200ConEstadoOk()
    {
        // Arrange & Act
        var response = await _client.GetAsync("/api/health");
        var body = await response.Content.ReadAsStringAsync();

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("ASCII SURVIVOR", body);
    }
}
