# Mistake: starts the climb from a's and b's own managers, so when a manages b it answers
# a's manager instead of a.
def solve(root, a, b):
    boss, todo = {root.val: None}, [root]
    while todo:
        node = todo.pop()
        for kid in (node.left, node.right):
            if kid is not None:
                boss[kid.val] = node.val
                todo.append(kid)
    above_a, x = set(), boss[a]
    while x is not None:
        above_a.add(x)
        x = boss[x]
    x = boss[b]
    while x is not None and x not in above_a:
        x = boss[x]
    return x if x is not None else root.val
