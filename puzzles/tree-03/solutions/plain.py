# Correct: finds the chain of managers from the top down to a, then again to b, and keeps
# the last person both chains share. Two full searches read most of the chart twice: silver.
def solve(root, a, b):
    def path_to(node, target, path):
        if node is None:
            return False
        path.append(node.val)
        if node.val == target:
            return True
        if path_to(node.left, target, path) or path_to(node.right, target, path):
            return True
        path.pop()
        return False

    pa, pb = [], []
    path_to(root, a, pa)
    path_to(root, b, pb)
    answer = None
    for x, y in zip(pa, pb):
        if x != y:
            break
        answer = x
    return answer
