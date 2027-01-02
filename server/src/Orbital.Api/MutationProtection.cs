using Microsoft.AspNetCore.Antiforgery;

namespace Orbital.Api;

internal sealed class MutationProtection(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, IAntiforgery antiforgery)
    {
        var request = context.Request;
        if (!request.Path.StartsWithSegments("/api", StringComparison.OrdinalIgnoreCase) ||
            HttpMethods.IsGet(request.Method) || HttpMethods.IsHead(request.Method) || HttpMethods.IsOptions(request.Method))
        {
            await next(context).ConfigureAwait(false);
            return;
        }

        if (!request.IsHttps || !await antiforgery.IsRequestValidAsync(context).ConfigureAwait(false))
        {
            await Results.Problem(statusCode: 403, extensions: new Dictionary<string, object?>(StringComparer.Ordinal)
                { ["code"] = "antiforgery_invalid" }).ExecuteAsync(context).ConfigureAwait(false);
            return;
        }
        await next(context).ConfigureAwait(false);
    }
}
