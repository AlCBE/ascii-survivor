using AsciiSurvivor.Application;
using AsciiSurvivor.Domain;

namespace AsciiSurvivor.UnitTests.Architecture;

public sealed class CleanArchitectureTests
{
    [Fact]
    public void DomainAssembly_AlRevisarReferencias_NoDependeDeCapasExternasNiFrameworks()
    {
        // Arrange
        var domainAssembly = typeof(GameRules).Assembly;
        var forbiddenPrefixes = new[]
        {
            "AsciiSurvivor.Application",
            "AsciiSurvivor.Infrastructure",
            "AsciiSurvivor.Api",
            "Microsoft.EntityFrameworkCore",
            "Microsoft.AspNetCore"
        };

        // Act
        var referencedNames = domainAssembly
            .GetReferencedAssemblies()
            .Select(a => a.Name ?? string.Empty)
            .ToArray();

        // Assert
        foreach (var forbidden in forbiddenPrefixes)
        {
            Assert.DoesNotContain(referencedNames, name =>
                name.StartsWith(forbidden, StringComparison.OrdinalIgnoreCase));
        }
    }

    [Fact]
    public void ApplicationAssembly_AlRevisarReferencias_NoDependeDeInfrastructureNiApi()
    {
        // Arrange
        var applicationAssembly = typeof(ApplicationAssemblyMarker).Assembly;
        var forbiddenPrefixes = new[]
        {
            "AsciiSurvivor.Infrastructure",
            "AsciiSurvivor.Api",
            "Microsoft.EntityFrameworkCore",
            "Microsoft.AspNetCore"
        };

        // Act
        var referencedNames = applicationAssembly
            .GetReferencedAssemblies()
            .Select(a => a.Name ?? string.Empty)
            .ToArray();

        // Assert
        foreach (var forbidden in forbiddenPrefixes)
        {
            Assert.DoesNotContain(referencedNames, name =>
                name.StartsWith(forbidden, StringComparison.OrdinalIgnoreCase));
        }
    }
}
