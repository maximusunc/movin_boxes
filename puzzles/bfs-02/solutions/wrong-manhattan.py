# Mistake: straight-line (Manhattan) distance, as if shelves weren't there.
def solve(grid, chargers):
    rows, cols = len(grid), len(grid[0])
    out = []
    for r in range(rows):
        row = []
        for c in range(cols):
            if grid[r][c] == 1 or not chargers:
                row.append(-1)
            else:
                row.append(min(abs(r - a) + abs(c - b) for a, b in chargers))
        out.append(row)
    return out
