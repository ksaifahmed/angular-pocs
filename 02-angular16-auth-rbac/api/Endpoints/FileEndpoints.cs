using System.Text;

namespace Api.Endpoints;

public static class FileEndpoints
{
    // Non-ASCII on purpose: ASP.NET emits both  filename=  (ASCII fallback) and  filename*=UTF-8''...  (RFC 6266/5987).
    public const string ReportBaseName = "Quartalsbericht-Zürich";

    public static void MapFileEndpoints(this IEndpointRouteBuilder app)
    {
        var files = app.MapGroup("/files").RequireAuthorization();

        files.MapGet("/report", (string? format, int? rows) =>
        {
            var count = Math.Clamp(rows ?? 20_000, 1, 200_000); // ~1 MB by default so progress is visible
            var sb = new StringBuilder();
            if (format == "txt")
            {
                sb.AppendLine("QUARTERLY REPORT (plain text)");
                for (var i = 1; i <= count; i++) sb.AppendLine($"Line {i}: revenue={i * 13 % 997} EUR");
                return Results.File(Encoding.UTF8.GetBytes(sb.ToString()), "text/plain; charset=utf-8", $"{ReportBaseName}.txt");
            }

            sb.AppendLine("id,region,product,units,revenue");
            for (var i = 1; i <= count; i++)
                sb.AppendLine($"{i},{(i % 3 == 0 ? "Zürich" : i % 3 == 1 ? "Berlin" : "Wien")},SKU-{i % 50:D3},{i % 17},{i * 13 % 997}.00");

            // Results.File sets Content-Length (needed for HttpEventType.DownloadProgress 'total') and Content-Disposition.
            return Results.File(Encoding.UTF8.GetBytes(sb.ToString()), "text/csv; charset=utf-8", $"{ReportBaseName}.csv");
        });

        // Simulates a download that fails: the client asked for a blob but gets application/problem+json.
        files.MapGet("/broken", () =>
            Results.Problem(statusCode: StatusCodes.Status404NotFound,
                title: "Report not available",
                detail: "The requested report has not been generated yet.",
                extensions: new Dictionary<string, object?> { ["reportId"] = "missing-2024-Q3" }));
    }
}
