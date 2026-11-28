# Correct but wasteful: for every person, searches their whole team for a and for b, and
# keeps the deepest person whose team holds both. Rereads the chart once per person.
def solve(root, a, b):
    def has(node, target):
        if node is None:
            return False
        return node.val == target or has(node.left, target) or has(node.right, target)

    best, todo = None, [root]
    while todo:
        node = todo.pop()
        if node is None:
            continue
        if has(node, a) and has(node, b):
            best = node.val  # a deeper common manager replaces a higher one
            todo = [node.left, node.right]
    return best
