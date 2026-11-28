# Correct but wasteful: measures the whole stack again from every pallet, even pallets in a
# stack it has already measured.
def solve(grid):
    rows, cols = len(grid), len(grid[0])
    biggest = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] != 1:
                continue
            seen = {(r, c)}
            todo = [(r, c)]
            while todo:
                a, b = todo.pop()
                for na, nb in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                    if 0 <= na < rows and 0 <= nb < cols and (na, nb) not in seen and grid[na][nb] == 1:
                        seen.add((na, nb))
                        todo.append((na, nb))
            biggest = max(biggest, len(seen))
    return biggest
