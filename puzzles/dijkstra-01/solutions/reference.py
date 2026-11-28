import heapq


def solve(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    cost = {}  # cells already read: cost of driving onto them

    def cost_of(cell):
        if cell not in cost:
            cost[cell] = grid[cell[0]][cell[1]]
        return cost[cell]

    best = {start: 0}
    prev = {start: None}
    heap = [(0, start)]
    while heap:
        d, cell = heapq.heappop(heap)
        if d > best[cell]:
            continue  # a cheaper way here was already handled
        if cell == goal:
            path = []
            while cell is not None:
                path.append(cell)
                cell = prev[cell]
            return path[::-1]
        r, c = cell
        for nxt in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nxt[0] < rows and 0 <= nxt[1] < cols:
                w = cost_of(nxt)
                if w < 0:
                    continue
                nd = d + w
                if nd < best.get(nxt, float("inf")):
                    best[nxt] = nd
                    prev[nxt] = cell
                    heapq.heappush(heap, (nd, nxt))
    return []
