namespace Api.Queue;

internal static class QueueServices
{
    public static IServiceCollection AddQueue(this IServiceCollection services)
    {
        services.AddSingleton<QueueGate>();
        services.AddSingleton<QueueSignal>();
        services.AddSingleton<QueuePauses>();
        services.AddSingleton<LookUpEntry>();
        services.AddScoped<EnterCodes>();
        services.AddScoped<ChangeEntry>();
        services.AddScoped<KeepEntries>();
        services.AddScoped<RestoreEntry>();
        services.AddHostedService<QueueWorker>();
        return services;
    }
}
