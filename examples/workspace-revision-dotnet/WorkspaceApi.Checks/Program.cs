using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Extensions.DependencyInjection;

await using var app = WorkspaceDemo.Create(port: 0);
await app.StartAsync();
var address = app.Services.GetRequiredService<IServer>()
    .Features.Get<IServerAddressesFeature>()!.Addresses.Single(url => url.Contains("127.0.0.1"));
using var client = new HttpClient { BaseAddress = new Uri(address) };

var a = await Read();
var b = await Read();
Require(a == new Snapshot(1, "Conflict rehearsal") && a == b, "Both planners read revision 1.");
using var first = await client.PutAsJsonAsync("/workspace", new { a.Revision, title = "Morning load" });
Require(first.StatusCode == HttpStatusCode.OK, "Planner A saves successfully.");
Require(await first.Content.ReadFromJsonAsync<Snapshot>() == new Snapshot(2, "Morning load"),
    "The first save returns revision 2 and A's title.");
using var stale = await client.PutAsJsonAsync("/workspace", new { b.Revision, title = "Afternoon load" });
Require(stale.StatusCode == HttpStatusCode.Conflict, "Planner B's stale save receives HTTP 409.");
Require(await Read() == new Snapshot(2, "Morning load"), "A's title and revision survive B's attempt.");

using var invalid = await client.PutAsJsonAsync("/workspace", new { revision = 2, title = "  " });
Require(invalid.StatusCode == HttpStatusCode.BadRequest, "An empty title receives HTTP 400.");
Require(await Read() == new Snapshot(2, "Morning load"), "Invalid data does not mutate the workspace.");

using var concurrentA = new HttpRequestMessage(HttpMethod.Put, "/workspace")
    { Content = JsonContent.Create(new { revision = 2, title = "Truck 1" }) };
using var concurrentB = new HttpRequestMessage(HttpMethod.Put, "/workspace")
    { Content = JsonContent.Create(new { revision = 2, title = "Truck 2" }) };
var parallel = await Task.WhenAll(client.SendAsync(concurrentA), client.SendAsync(concurrentB));
try
{
    Require(parallel.Count(response => response.StatusCode == HttpStatusCode.OK) == 1 &&
        parallel.Count(response => response.StatusCode == HttpStatusCode.Conflict) == 1,
        "Exactly one concurrent save at revision 2 wins.");
    var winner = await parallel.Single(response => response.StatusCode == HttpStatusCode.OK)
        .Content.ReadFromJsonAsync<Snapshot>();
    Require(winner?.Revision == 3 && await Read() == winner, "The server keeps the winning snapshot.");
}
finally
{
    foreach (var response in parallel) response.Dispose();
}

Console.WriteLine("PASS: real HTTP checks for stale, invalid and simultaneous saves.");

async Task<Snapshot> Read() =>
    await client.GetFromJsonAsync<Snapshot>("/workspace") ?? throw new InvalidOperationException("Missing workspace.");

static void Require(bool condition, string message)
{
    if (!condition) throw new InvalidOperationException(message);
}

sealed record Snapshot(int Revision, string Title);
