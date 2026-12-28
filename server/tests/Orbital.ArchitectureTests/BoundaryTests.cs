using System.Reflection;
using System.Runtime.CompilerServices;
using System.Xml.Linq;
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
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root != null && !File.Exists(Path.Combine(root.FullName, "Orbital.sln")))
            root = root.Parent;
        Assert.NotNull(root);
        var projects = Directory.GetFiles(Path.Combine(root.FullName, "src"), "*.csproj", SearchOption.AllDirectories)
            .ToDictionary(file => Path.GetFileNameWithoutExtension(file));
        foreach (var name in Modules.Append("Orbital.Api")) Assert.Contains(name, projects.Keys);
        foreach (var (name, file) in projects)
        {
            var isContract = Modules.Any(module => name == module + ".Contracts");
            Assert.True(isContract || Modules.Contains(name) || name == "Orbital.Api", $"Unknown project {name}");
            foreach (var reference in XDocument.Load(file).Descendants("ProjectReference"))
            {
                var target = Path.GetFileNameWithoutExtension(((string)reference.Attribute("Include")!).Replace('\\', '/'));
                Assert.Contains(target, projects.Keys);
                Assert.True(Allowed(name, target), $"Forbidden project reference {name} -> {target}");
            }
        }
    }

    [Fact]
    public void ImplementationDetailsStayInternalAndCompiledReferencesAreAllowed()
    {
        foreach (var module in Modules)
        {
            var assembly = Assembly.Load(module);
            Assert.Empty(assembly.GetCustomAttributes<InternalsVisibleToAttribute>());
            var registration = module + "." + module.Split('.').Last() + "Module";
            Assert.Contains(assembly.ExportedTypes, type => type.FullName == registration);
            foreach (var type in assembly.ExportedTypes)
                Assert.True(type.FullName == registration || type.Namespace == module + ".Contracts",
                    $"Leaked type {type.FullName}");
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
