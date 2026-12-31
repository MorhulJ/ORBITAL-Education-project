using System.Diagnostics;
using System.Security.Cryptography;

namespace Orbital.IntegrationTests;

// This test owns its Compose project. No caller-supplied server or connection string.
internal sealed class DisposablePostgres : IAsyncDisposable
{
    private readonly string project = "orbital-test-" + Guid.NewGuid().ToString("N");
    private readonly string password = RandomNumberGenerator.GetHexString(64);
    private readonly string directory = FindComposeDirectory();
    private bool started;

    public int Port { get; private set; }

    private static string FindComposeDirectory()
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (folder != null && !File.Exists(Path.Combine(folder.FullName, "Orbital.sln")))
            folder = folder.Parent;
        return Path.Combine(folder?.FullName ?? throw new DirectoryNotFoundException("Orbital.sln"), "postgres");
    }

    public async Task Start()
    {
        static bool Local(string endpoint) =>
            endpoint.StartsWith("unix:///", StringComparison.Ordinal) ||
            endpoint.StartsWith("npipe:////./pipe/", StringComparison.Ordinal);

        var host = Environment.GetEnvironmentVariable("DOCKER_HOST");
        if ((!string.IsNullOrEmpty(host) && !Local(host)) ||
            !Local(await Run(["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"])))
            throw new InvalidOperationException("Use a local Docker socket or named pipe.");

        started = true;
        await Compose("up", "--detach", "--wait", "--wait-timeout", "60");
        var address = await Compose("port", "db", "5432");
        if (!address.StartsWith("127.0.0.1:", StringComparison.Ordinal))
            throw new InvalidOperationException("Expected a loopback-only port.");
        Port = int.Parse(address.Split(':')[1], System.Globalization.CultureInfo.InvariantCulture);
    }

    public async Task Restore(IEnumerable<string> roles)
    {
        // Use the matching server tools. The archive lives only on the container's tmpfs.
        await Exec("pg_dump", "-Fc", "-f", "/tmp/probe.dump", "orbital_probe");
        await Exec("createdb", "-T", "template0", "orbital_restore");
        await Exec("psql", "-X", "-v", "ON_ERROR_STOP=1", "-d", "orbital_restore",
            "-c", "REVOKE ALL ON DATABASE orbital_restore FROM PUBLIC");
        await Exec("pg_restore", "--exit-on-error", "--single-transaction",
            "-d", "orbital_restore", "/tmp/probe.dump");
        // pg_dump excludes cluster roles. The new database needs its own CONNECT grants.
        await Exec("psql", "-X", "-v", "ON_ERROR_STOP=1", "-d", "orbital_restore",
            "-c", $"GRANT CONNECT ON DATABASE orbital_restore TO {string.Join(", ", roles)}");
    }

    // Only generated role names and hex secrets. psql hashes the password client-side.
    public Task ConfigureLogin(string role, string secret) =>
        Run([.. ComposeArgs, "exec", "-T", "-u", "postgres", "db", "psql", "-X", "-v",
            "ON_ERROR_STOP=1", "-d", "orbital_probe", "-c", @"\password " + role], $"{secret}\n{secret}\n");

    private string[] ComposeArgs => ["compose", "-p", project, "-f", "compose.yaml"];

    private Task<string> Exec(params string[] args) =>
        Compose(["exec", "-T", "-u", "postgres", "db", .. args]);

    private Task<string> Compose(params string[] args) =>
        Run([.. ComposeArgs, .. args]);

    private async Task<string> Run(string[] args, string? input = null)
    {
        var info = new ProcessStartInfo("docker")
        {
            WorkingDirectory = directory, RedirectStandardOutput = true,
            RedirectStandardError = true, RedirectStandardInput = true, UseShellExecute = false
        };
        info.Environment["ORBITAL_PG_BOOTSTRAP"] = password;
        info.Environment["COMPOSE_DISABLE_ENV_FILE"] = "1";
        foreach (var arg in args) info.ArgumentList.Add(arg);
        using var process = Process.Start(info) ?? throw new InvalidOperationException("Cannot start Docker.");
        var output = process.StandardOutput.ReadToEndAsync();
        var errors = process.StandardError.ReadToEndAsync();
        if (input != null) await process.StandardInput.WriteAsync(input);
        process.StandardInput.Close();
        using var timeout = new CancellationTokenSource(TimeSpan.FromMinutes(4));
        try { await process.WaitForExitAsync(timeout.Token); }
        catch (OperationCanceledException exception)
        {
            process.Kill(entireProcessTree: true);
            throw new TimeoutException($"Docker timed out for {project}.", exception);
        }
        if (process.ExitCode != 0)
        {
            var message = input == null ? (await errors).Replace(password, "[redacted]") : "Login setup failed.";
            throw new InvalidOperationException($"Docker failed for {project}: {message}");
        }
        return (await output).Trim();
    }

    public async ValueTask DisposeAsync()
    {
        if (started) await Compose("down", "--volumes");
    }
}
