# Correct Dijkstra, but it reads a neighbor's cost every time it relaxes it: silver.
import heapq


def solve(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    best = {start: 0}
    prev = {start: None}
    heap = [(0, start)]
    while heap:
        d, cell = heapq.heappop(heap)
        if d > best[cell]:
            continue
        if cell == goal:
            path = []
            while cell is not None:
                path.append(cell)
                cell = prev[cell]
            return path[::-1]
        r, c = cell
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] >= 0:
                nd = d + grid[nr][nc]
                if nd < best.get((nr, nc), float("inf")):
                    best[(nr, nc)] = nd
                    prev[(nr, nc)] = cell
                    heapq.heappush(heap, (nd, (nr, nc)))
    return []
