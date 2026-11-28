# Mistake: always steps onto the cheapest unvisited neighbor, backing up at dead ends.
# Each step looks cheap; the route as a whole usually isn't.
def solve(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    path, seen = [start], {start}

    def walk(cell):
        if cell == goal:
            return True
        r, c = cell
        options = []
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < rows and 0 <= nc < cols and (nr, nc) not in seen and grid[nr][nc] >= 0:
                options.append((grid[nr][nc], (nr, nc)))
        for _, nxt in sorted(options):
            seen.add(nxt)
            path.append(nxt)
            if walk(nxt):
                return True
            path.pop()
        return False

    return path if walk(start) else []
