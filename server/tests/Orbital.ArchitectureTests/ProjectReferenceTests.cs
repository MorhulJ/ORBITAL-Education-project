using Xunit;
using Xunit.Sdk;

namespace Orbital.ArchitectureTests;

// Real SDK evaluation without compiling or restoring the synthetic projects.
public sealed class ProjectReferenceTests
{
    private static readonly string[] Projects = ["Orbital.Progress", "Orbital.Identity", "Orbital.Lessons", "Orbital.Lessons.Contracts"];

    [Theory]
    [InlineData("", "Orbital.Lessons", "", "Debug", "Forbidden project reference")]
    [InlineData("Directory.Build.targets", "Orbital.Lessons", "", "Release", "Forbidden project reference")]
    [InlineData("Directory.Build.props", "Orbital.Identity", "Debug", "Debug", "Forbidden project reference")]
    [InlineData("Directory.Build.targets", "Orbital.Identity", "Release", "Release", "Forbidden project reference")]
    [InlineData("", "Orbital.Unexpected", "", "Release", "Unexpected project")]
    [InlineData("", "outside/Orbital.Lessons.Contracts", "", "Debug", "Unexpected project")]
    [InlineData("Directory.Build.targets", "nested/../Orbital.Lessons.Contracts", "", "Release", null)]
    public void EvaluatesUnusedItemsAndChecksCanonicalDestinations(
        string import, string target, string condition, string configuration, string? failure)
    {
        var directory = Directory.CreateTempSubdirectory("orbital references ");
        try
        {
            var projects = Projects
                .ToDictionary(name => name, name => Path.Combine(directory.FullName, name + ".csproj"), StringComparer.Ordinal);
            var source = projects["Orbital.Progress"];
            var when = condition.Length == 0 ? "" : $" Condition=\"'$(Configuration)' == '{condition}'\"";
            var items = $"<ItemGroup{when}><ProjectReference Include=\"{target}.csproj\" /></ItemGroup>";
            if (import.Length > 0)
            {
                File.WriteAllText(Path.Combine(directory.FullName, import), $"<Project>{items}</Project>");
                items = "";
            }
            File.WriteAllText(source, $"""
                <Project Sdk="Microsoft.NET.Sdk">
                  <PropertyGroup><TargetFramework>net10.0</TargetFramework></PropertyGroup>
                  {items}
                </Project>
                """);

            if (condition.Length > 0)
                Assert.Empty(ProjectEvaluation.References(source, configuration is "Debug" ? "Release" : "Debug"));
            if (failure is null)
            {
                Assert.Equal(projects["Orbital.Lessons.Contracts"], Assert.Single(ProjectEvaluation.References(source, configuration)));
                BoundaryTests.CheckReferences(source, configuration, projects);
                return;
            }

            var error = Assert.Throws<TrueException>(() => BoundaryTests.CheckReferences(source, configuration, projects));
            Assert.Contains(failure, error.Message, StringComparison.Ordinal);
            Assert.Contains(configuration, error.Message, StringComparison.Ordinal);
        }
        finally
        {
            directory.Delete(recursive: true);
        }
    }
}
