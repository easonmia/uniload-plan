using System.Net;

var app = WorkspaceDemo.Create(args);
await app.RunAsync();

public static class WorkspaceDemo
{
    public static WebApplication Create(string[]? args = null, int port = 5192)
    {
        var builder = WebApplication.CreateBuilder(args ?? []);
        builder.WebHost.ConfigureKestrel(options => options.Listen(IPAddress.Loopback, port));
        var app = builder.Build();
        var workspace = new WorkspaceStore();
        app.MapGet("/workspace", () => workspace.Read());
        app.MapPut("/workspace", (SaveRequest request) =>
        {
            var title = request.Title?.Trim();
            if (request.Revision is not > 0 || string.IsNullOrEmpty(title) || title.Length > 120)
                return Results.BadRequest(new { message = "Provide a positive revision and a title of up to 120 characters." });

            var saved = workspace.Save(request.Revision.Value, title);
            return saved is null
                ? Results.Conflict(new { message = "The workspace changed. Reload before saving." })
                : Results.Ok(saved);
        });
        return app;
    }

    private sealed record SaveRequest(int? Revision, string? Title);
}
