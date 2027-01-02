using System.IO.Pipes;
using System.Text.Json;
using System.Threading.Channels;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Npgsql;

namespace Orbital.Identity.Infrastructure;

// Synthetic mail is delivered only to a local OS peer. No HTTP inbox, disk spool or token logging.
internal sealed class DevelopmentMail : BackgroundService
{
    private readonly Channel<string> _messages = Channel.CreateBounded<string>(
        new BoundedChannelOptions(64) { FullMode = BoundedChannelFullMode.DropOldest, SingleReader = true });

    internal bool Enabled { get; }

    public DevelopmentMail(IHostEnvironment environment, IConfiguration configuration)
    {
        if (!environment.IsDevelopment() || !configuration.GetValue<bool>("Identity:EnableSyntheticMail"))
            return;

        var db = new NpgsqlConnectionStringBuilder(configuration.GetConnectionString("Identity"));
        Enabled = db.Host is "localhost" or "127.0.0.1" or "::1"
            && db.Username is "orbital_identity_app" && db.Database is "orbital_probe";
    }

    internal void Deliver(string email, string purpose, Guid id, string proof)
    {
        if (Enabled)
            _messages.Writer.TryWrite(JsonSerializer.Serialize(new { email, purpose, token = $"{id:N}.{proof}" }));
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!Enabled)
            return;

        await foreach (var message in _messages.Reader.ReadAllAsync(stoppingToken).ConfigureAwait(false))
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken);
            timeout.CancelAfter(TimeSpan.FromMinutes(2));
            try
            {
                var pipe = new NamedPipeServerStream($"orbital-mail-{Environment.ProcessId}",
                    PipeDirection.Out, 1, PipeTransmissionMode.Byte, PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly);
                await using var pipeLifetime = pipe.ConfigureAwait(false);
                await pipe.WaitForConnectionAsync(timeout.Token).ConfigureAwait(false);
                var writer = new StreamWriter(pipe, leaveOpen: true);
                await using var writerLifetime = writer.ConfigureAwait(false);
                await writer.WriteLineAsync(message.AsMemory(), timeout.Token).ConfigureAwait(false);
            }
            catch (OperationCanceledException) when (!stoppingToken.IsCancellationRequested)
            {
                // Uncollected development mail expires without a persistent copy.
            }
            catch (IOException)
            {
                // Reader disconnected. A new request can issue a fresh message.
            }
        }
    }
}
