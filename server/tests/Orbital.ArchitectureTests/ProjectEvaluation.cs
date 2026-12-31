using System.Diagnostics;
using System.Globalization;
using System.Text.Json;
using Xunit;

namespace Orbital.ArchitectureTests;

internal static class ProjectEvaluation
{
    internal static DirectoryInfo ServerRoot()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root != null && !File.Exists(Path.Combine(root.FullName, "Orbital.sln")))
            root = root.Parent;
        Assert.NotNull(root);
        return root;
    }

    // Ask the installed SDK for the final item set after imports, conditions and item transforms.
    // No build target runs. The result file keeps MSBuild diagnostics out of the JSON.
    internal static string[] References(string project, string configuration)
    {
        var result = Path.GetTempFileName();
        try
        {
            var start = new ProcessStartInfo("dotnet")
            {
                WorkingDirectory = ServerRoot().FullName,
                UseShellExecute = false,
                ArgumentList =
                {
                    "msbuild", project, "-nologo", "-verbosity:quiet", "-property:Configuration=" + configuration,
                    "-getProperty:AssemblyName", "-getItem:ProjectReference", "-getResultOutputFile:" + result,
                },
            };
            using var process = Process.Start(start) ?? throw new InvalidOperationException("Cannot run MSBuild.");
            if (!process.WaitForExit(60_000))
            {
                process.Kill(entireProcessTree: true);
                throw new TimeoutException($"MSBuild timed out evaluating {project} ({configuration})");
            }
            Assert.True(process.ExitCode == 0, string.Create(CultureInfo.InvariantCulture,
                $"MSBuild failed for {project} ({configuration}), exit {process.ExitCode}"));
            using var document = JsonDocument.Parse(File.ReadAllBytes(result));
            var root = document.RootElement;
            Assert.Equal(Path.GetFileNameWithoutExtension(project), root.GetProperty("Properties").GetProperty("AssemblyName").GetString());
            return root.GetProperty("Items").GetProperty("ProjectReference").EnumerateArray()
                .Select(item => Path.GetFullPath(item.GetProperty("FullPath").GetString()!)).ToArray();
        }
        finally
        {
            File.Delete(result);
        }
    }
}
