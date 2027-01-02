using System.Text.Json.Serialization;

namespace Orbital.Identity.Features;

[JsonSerializable(typeof(Sessions.View))]
[JsonSerializable(typeof(IdentityEndpoints.Csrf))]
internal sealed partial class IdentityJson : JsonSerializerContext;
