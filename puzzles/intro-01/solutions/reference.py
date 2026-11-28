def solve(grid, start, goal):
    r, c = start
    route = [start]
    while c < goal[1]:
        c += 1
        if grid[r][c] == 1:  # a shelf in the way: no route
            return []
        route.append((r, c))
    return route
