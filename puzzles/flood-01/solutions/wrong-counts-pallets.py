# Mistake: counts pallets, not stacks of touching pallets.
def solve(grid):
    return sum(1 for row in grid for v in row if v == 1)
