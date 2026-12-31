// Test only: writes instance, cluster and triangle of every pixel, which does not depend on the order of the cluster slots.

[[vk::binding(0, 0)]] [[vk::image_format("r32ui")]] RWTexture2D<uint> VisibleTokens;
[[vk::binding(1, 0)]] StructuredBuffer<uint4>                         VisibleClusters;
[[vk::binding(2, 0)]] RWStructuredBuffer<uint2>                       Resolved;

[shader("compute")]
[numthreads(8, 8, 1)]
void ReadbackEntry(uint3 Position : SV_DispatchThreadID)
{
    uint Width, Height;
    VisibleTokens.GetDimensions(Width, Height);
    if (Position.x >= Width || Position.y >= Height)
    {
        return;
    }
    uint  Token = VisibleTokens[Position.xy];
    uint2 Pixel = uint2(0u, 0u);
    if (Token != 0u)
    {
        uint4 Entry = VisibleClusters[(Token - 1u) >> 7u];
        Pixel       = uint2((Entry.x << 20u) | Entry.y, ((Token - 1u) & 0x7Fu) + 1u);
    }
    Resolved[Position.y * Width + Position.x] = Pixel;
}
