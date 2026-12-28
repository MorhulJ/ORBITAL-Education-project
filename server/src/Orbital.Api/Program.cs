using Orbital.Classrooms;
using Orbital.Guide;
using Orbital.Identity;
using Orbital.Lessons;
using Orbital.Progress;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddIdentityModule(builder.Configuration.GetConnectionString("Identity"));
builder.Services.AddClassroomsModule(builder.Configuration.GetConnectionString("Classrooms"));
builder.Services.AddLessonsModule(builder.Configuration.GetConnectionString("Lessons"));
builder.Services.AddProgressModule(builder.Configuration.GetConnectionString("Progress"));
builder.Services.AddGuideModule(builder.Configuration.GetConnectionString("Guide"));

var app = builder.Build();
app.UseExceptionHandler();
app.UseStatusCodePages();
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

// Liveness only. No database or external provider is needed to start the host.
app.MapGet("/api/health", () => new HealthResponse("ok")).WithName("GetHealth");
app.Run();

public sealed record HealthResponse(string Status);

// Entry point for WebApplicationFactory.
public partial class Program { }
