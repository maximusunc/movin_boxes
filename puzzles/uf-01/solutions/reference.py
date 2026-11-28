def solve(n, belts):
    parent = list(range(n))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]  # path halving
            x = parent[x]
        return x

    networks = n
    for a, b in belts:  # read each belt once
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[ra] = rb
            networks -= 1
    return networks
