def solve(n, belts):
    parent = list(range(n))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]  # path halving
            x = parent[x]
        return x

    for belt in belts:  # read each belt once
        a, b = belt
        ra, rb = find(a), find(b)
        if ra == rb:
            return belt  # already joined: this belt closes the loop
        parent[ra] = rb
    return []
