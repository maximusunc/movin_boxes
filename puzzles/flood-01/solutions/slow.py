# Correct but wasteful: labels every pallet, then keeps re-scanning the whole floor, merging
# neighboring labels, until nothing changes.
def solve(grid):
    rows, cols = len(grid), len(grid[0])
    label = {}
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == 1:
                label[(r, c)] = r * cols + c
    changed = True
    while changed:
        changed = False
        for r in range(rows):
            for c in range(cols):
                if grid[r][c] != 1:
                    continue
                for nr, nc in ((r + 1, c), (r, c + 1)):
                    if nr < rows and nc < cols and grid[nr][nc] == 1:
                        lo = min(label[(r, c)], label[(nr, nc)])
                        if label[(r, c)] != lo or label[(nr, nc)] != lo:
                            label[(r, c)] = label[(nr, nc)] = lo
                            changed = True
    return len(set(label.values()))
