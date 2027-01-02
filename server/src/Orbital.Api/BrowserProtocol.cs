using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace Orbital.Api;

internal static class BrowserProtocol
{
    internal static void Describe(OpenApiOptions options)
    {
        options.AddDocumentTransformer((document, _, _) =>
        {
            document.Components ??= new OpenApiComponents();
            document.Components.SecuritySchemes ??= new Dictionary<string, IOpenApiSecurityScheme>(StringComparer.Ordinal);
            document.Components.SecuritySchemes.Add("session", new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.ApiKey, In = ParameterLocation.Cookie, Name = "__Host-Orbital.Session"
            });
            return Task.CompletedTask;
        });

        options.AddOperationTransformer((operation, context, _) =>
        {
            var metadata = context.Description.ActionDescriptor.EndpointMetadata;
            if (metadata.OfType<IAuthorizeData>().Any() && !metadata.OfType<IAllowAnonymous>().Any())
            {
                var cookie = new OpenApiSecuritySchemeReference("session", context.Document);
                operation.Security = [new OpenApiSecurityRequirement { [cookie] = [] }];
                operation.Responses!.TryAdd("401", new OpenApiResponse { Description = "Session required or expired" });
            }
            if (context.Description.HttpMethod is "POST" or "PATCH" or "DELETE" or "PUT")
            {
                operation.Parameters ??= [];
                operation.Parameters.Add(new OpenApiParameter
                {
                    Name = "X-CSRF-TOKEN", In = ParameterLocation.Header, Required = true,
                    Schema = new OpenApiSchema { Type = JsonSchemaType.String },
                    Description = "Obtain with the same browser cookies from GET /api/auth/antiforgery."
                });
                operation.Responses!.TryAdd("403", new OpenApiResponse { Description = "Forbidden or invalid antiforgery pair" });
            }
            return Task.CompletedTask;
        });
    }
}
