internal sealed record WorkspaceSnapshot(int Revision, string Title);

internal sealed class WorkspaceStore
{
    private readonly object gate = new();
    private WorkspaceSnapshot current = new(1, "Conflict rehearsal");

    public WorkspaceSnapshot Read()
    {
        lock (gate)
            return current;
    }

    public WorkspaceSnapshot? Save(int expectedRevision, string title)
    {
        lock (gate)
        {
            if (expectedRevision != current.Revision)
                return null;

            current = new WorkspaceSnapshot(current.Revision + 1, title);
            return current;
        }
    }
}
