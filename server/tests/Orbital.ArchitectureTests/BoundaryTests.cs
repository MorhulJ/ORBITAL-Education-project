using System.Reflection;
using System.Runtime.CompilerServices;
using System.Xml.Linq;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Orbital.ArchitectureTests;

public sealed class BoundaryTests
{
    private static readonly string[] Modules =
        ["Orbital.Classrooms", "Orbital.Guide", "Orbital.Identity", "Orbital.Lessons", "Orbital.Progress"];

    // ADR 0003. Only contract assemblies may cross module boundaries.
    private static bool Allowed(string from, string to)
    {
        if (from == "Orbital.Api") return Modules.Contains(to);
        if (!Modules.Contains(from)) return false;
        if (to == from + ".Contracts") return true;
        return (from, to) switch
        {
            ("Orbital.Progress", "Orbital.Classrooms.Contracts" or "Orbital.Lessons.Contracts") => true,
            ("Orbital.Guide", "Orbital.Classrooms.Contracts" or "Orbital.Progress.Contracts") => true,
            _ => false
        };
    }

    [Fact]
    public void ProjectReferencesFollowTheMatrixEvenIfUnused()
    {
        var root = ProjectEvaluation.ServerRoot();
        var projects = Directory.GetFiles(Path.Combine(root.FullName, "src"), "*.csproj", SearchOption.AllDirectories)
            .ToDictionary(file => Path.GetFileNameWithoutExtension(file));
        foreach (var name in Modules.Append("Orbital.Api")) Assert.Contains(name, projects.Keys);
        foreach (var (name, file) in projects)
        {
            var isContract = Modules.Any(module => name == module + ".Contracts");
            Assert.True(isContract || Modules.Contains(name) || name == "Orbital.Api", $"Unknown project {name}");
            // Retain the original direct-declaration guard even for inactive literal references.
            // Resolve expressions, imported items and canonical destinations through the SDK below.
            foreach (var include in XDocument.Load(file).Descendants("ProjectReference").Attributes("Include"))
            {
                if (include.Value.IndexOfAny(['$', '@', '%', '*', '?', ';']) >= 0) continue;
                var target = Path.GetFileNameWithoutExtension(include.Value.Replace('\\', '/'));
                Assert.Contains(target, projects.Keys);
                Assert.True(Allowed(name, target), $"Forbidden project reference {name} -> {target}");
            }
            foreach (var configuration in new[] { "Debug", "Release" })
                CheckReferences(file, configuration, projects);
        }
    }

    internal static void CheckReferences(string project, string configuration, IReadOnlyDictionary<string, string> projects)
    {
        var name = Path.GetFileNameWithoutExtension(project);
        var comparison = OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
        foreach (var path in ProjectEvaluation.References(project, configuration))
        {
            var target = projects.SingleOrDefault(pair => string.Equals(Path.GetFullPath(pair.Value), path, comparison)).Key;
            Assert.True(target is not null,
                $"Unexpected project {path} referenced by {name} ({configuration})");
            Assert.True(Allowed(name, target), $"Forbidden project reference {name} -> {target} ({configuration})");
        }
    }

    private static bool IsRegistration(string module, string? fullName) =>
        string.Equals(fullName, module + "." + module.Split('.').Last() + "Module", StringComparison.Ordinal);

    [Theory]
    [InlineData("Orbital.Identity.IdentityModule", true)]
    [InlineData("Orbital.Identity.Contracts.UnintendedPublic", false)]
    [InlineData("Orbital.Identity.Infrastructure.IdentityDbContext", false)]
    [InlineData("Orbital.Guide.GuideModule", false)]
    public void ImplementationExportsAreOwnerSpecific(string name, bool expected) =>
        Assert.Equal(expected, IsRegistration("Orbital.Identity", name));

    [Fact]
    public void ImplementationDetailsStayInternalAndCompiledReferencesAreAllowed()
    {
        foreach (var module in Modules)
        {
            var assembly = Assembly.Load(module);
            Assert.Empty(assembly.GetCustomAttributes<InternalsVisibleToAttribute>());
            var exports = assembly.GetExportedTypes();
            foreach (var type in exports)
                Assert.True(IsRegistration(module, type.FullName), $"Leaked type {type.FullName}");
            var registration = Assert.Single(exports);
            Assert.True(registration.IsAbstract && registration.IsSealed);
            var member = Assert.Single(registration.GetMembers(BindingFlags.Public | BindingFlags.DeclaredOnly |
                                                               BindingFlags.Static | BindingFlags.Instance));
            var method = Assert.IsType<MethodInfo>(member, exactMatch: false);
            Assert.Equal("Add" + registration.Name, method.Name);
            Assert.True(method.IsStatic && !method.IsGenericMethod && method.IsDefined(typeof(ExtensionAttribute)));
            Assert.Equal(typeof(IServiceCollection), method.ReturnType);
            Assert.Equal(new[] { typeof(IServiceCollection), typeof(string) }, method.GetParameters().Select(p => p.ParameterType));
            foreach (var dependency in assembly.GetReferencedAssemblies())
                if (dependency.Name!.StartsWith("Orbital.", StringComparison.Ordinal))
                    Assert.True(Allowed(module, dependency.Name), $"{module} -> {dependency.Name}");
        }
    }

    [Theory]
    [InlineData("Orbital.Progress", "Orbital.Lessons.Contracts", true)]
    [InlineData("Orbital.Progress", "Orbital.Lessons", false)]
    [InlineData("Orbital.Lessons", "Orbital.Progress.Contracts", false)]
    [InlineData("Orbital.Guide", "Orbital.Lessons.Contracts", false)]
    [InlineData("Orbital.Progress.Contracts", "Orbital.Guide", false)]
    [InlineData("Orbital.Identity", "Orbital.Api", false)]
    public void AllowedGraphRejectsBackEdgesAndPrivateReferences(string from, string to, bool expected)
        => Assert.Equal(expected, Allowed(from, to));
}
